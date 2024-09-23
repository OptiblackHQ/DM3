const Mixpanel = require('mixpanel');
const fetch = require('node-fetch');
const Base64 = require('js-base64').Base64;
const _ = require('underscore');
const readline = require('readline');
const fs = require('graceful-fs');
const pLimit = require('p-limit');

//max conncurrent is 50 or 25
let max_conncurrent_connections;
let envVariables = process.env.NODE_ENV;
envVariables.includes('prod') || envVariables.includes('dev') ? max_conncurrent_connections = 50 : max_conncurrent_connections = 25;


const limit = pLimit(max_conncurrent_connections);


process.on('message', (msg) => {
    let {
        command,
        dataLocation,
        spec
    } = msg;

    if (command === "sendData") {
        global.dataFolder = dataLocation.dataFolder;
        sendAllData(spec);
    }
});


console.log('Sending to Mixpanel... this may take some time');

//storage containers
let arrayOfEvents = [];
let arrayOfUserProfiles = [];
let arrayOfGroupProfiles = [];

//implementation
function sendAllData(spec) {
    sendEvents(spec)
        .then(sendProfiles)
        .then(sendGroups)
        .then(() => {
            console.log('all data sent!');
            process.send({
                command: "complete",
                dataFolder: dataFolder
            });
        });
}


//SEND EVENTS
function sendEvents(spec) {
    const mixpanel_importer = Mixpanel.init(spec.token, {
        secret: spec.secret,
        debug: true,
        verbose: true
    });



    
    return new Promise(function(resolve, reject) {
        const readInterfaceEvents = readline.createInterface({
            input: fs.createReadStream(`${dataFolder}/payloadData-events.txt`),
            //output: process.stdout,
            console: false
        });

        readInterfaceEvents.on('line', function(line) {
            if (line) {
                let event = JSON.parse(line);
                arrayOfEvents.push(event);
            }
        });

        readInterfaceEvents.on('close', () => {            

            // old implemention with p-Limit
            // limit(() => {
            //     mixpanel_importer.import_batch(arrayOfEvents, {
            //         max_concurrent_requests: 20
            //     }, () => {
            //         arrayOfEvents.length = 0;
            //         console.log('events sent!');
            //         resolve();
            //     });
            // });


            mixpanel_importer.import_batch(arrayOfEvents, {
                max_concurrent_requests: max_conncurrent_connections
            }, () => {
                arrayOfEvents.length = 0;
                console.log('\nevents sent!');
                resolve();
            });


        });

    });

}


//SEND PROFILES
function sendProfiles() {
    //console.log('parsing profiles...')
    return new Promise(function(resolve, reject) {
        const readInterfaceUserProfiles = readline.createInterface({
            input: fs.createReadStream(`${dataFolder}/payloadData-people.txt`),
            //output: process.stdout,
            console: false
        });

        readInterfaceUserProfiles.on('line', function(line) {
            if (line) {
                let user = JSON.parse(line);
                arrayOfUserProfiles.push(user);
            }
        });

        readInterfaceUserProfiles.on('close', () => {
            console.log('sending profiles...')
            let dataChunks = _.chunk(arrayOfUserProfiles, 1500);

            fetchAll(dataChunks, '/engage').then((results) => {
                arrayOfUserProfiles.length = 0;
                console.log('profiles sent!')
                resolve();
            });
        });

    });
}




//SEND GROUP UPDATES
function sendGroups() {
    //console.log('parsing groups...');
    return new Promise(function(resolve, reject) {
        const readInterfaceGroupProfiles = readline.createInterface({
            input: fs.createReadStream(`${dataFolder}/payloadData-groups.txt`),
            //output: process.stdout,
            console: false
        });

        readInterfaceGroupProfiles.on('line', function(line) {
            if (line) {
                let group = JSON.parse(line);
                arrayOfGroupProfiles.push(group);
            }
        });
        console.log('sending groups...')
        readInterfaceGroupProfiles.on('close', () => {

            let dataChunks = _.chunk(arrayOfGroupProfiles, 50);
            fetchAll(dataChunks, '/groups').then((results) => {
                arrayOfGroupProfiles.length = 0;
                console.log('groups sent!');
                resolve();
            });

        });

    });
}



//utility used for sending data in chunks
async function fetchAll(dataChunks, endpoint) {
    let results = await Promise.all(dataChunks.map((chunk) => {
        let stringData = Base64.encode(JSON.stringify(chunk));
        return limit(() => {
            return fetch(`https://api.mixpanel.com${endpoint}?verbose=0`, {
                "method": "POST",
                "body": "data=" + stringData
            });
        });

    })).then(function(responses) {
        return Promise.all(responses.map(function(response) {
            return response.json();
        }));
    }).then(function(data) {
        return data;
    }).catch(function(error) {
        // if there's an error, log it
        console.log(error);
    });

    return results;
}


exports.sendData = sendAllData;