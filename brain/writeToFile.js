// PATCHING AS PER: https://stackoverflow.com/questions/38099671/node-js-on-windows-frequently-fails-with-emfile-too-many-open-files
//const fs = require('fs')
const fs = require('graceful-fs');
const path = require('path');

//const streams = {};

function writeToFileSync(data, type, dataFolder = global.folders.dataFolder) {
    const filePath = path.resolve(dataFolder);
    
    //if the file streams have not been created; make them
    // if (!streams.created) {
    //     streams.created = true;
    //     streams.events =  fs.createWriteStream(`${filePath}/payloadData-events.txt`, {flags: 'a'});
    //     streams.people =  fs.createWriteStream(`${filePath}/payloadData-people.txt`, {flags: 'a'});
    //     streams.groups =  fs.createWriteStream(`${filePath}/payloadData-groups.txt`, {flags: 'a'});
    // }
    //streams[type].write(JSON.stringify(data));

    //write leftovers
    if (data === null) {
        writeData(filePath);         
        return true;
    }

    counter++;
    let dataToWrite = JSON.stringify(data);

    if (type === "events") {
        dataStringEvents += dataToWrite + '\n';
    }

    else if (type === "people") {
        dataStringPeople += dataToWrite + '\n';
    }

    else if (type === "groups") {
        dataStringGroups += dataToWrite + '\n';
    }

    else {
        throw new Error(`failed to write data to file:
            type : ${type}
            data: ${JSON.stringify(data, null, 2)}`) ;
    }

    //every 250k operations, write the data
    if (counter >= 250000) {        
        writeData(filePath);        
        return true;
    }

    else {
        return false;
    }
    

    //this works, but is SLOOOOOOW!!!
    //fs.appendFileSync(`${filePath}/payloadData-${type}.txt`, JSON.stringify(data) + '\n');

}



function writeData(filePath) {
    counter = 0;
    fs.appendFileSync(`${filePath}/payloadData-events.txt`, dataStringEvents);
    fs.appendFileSync(`${filePath}/payloadData-people.txt`, dataStringPeople);
    fs.appendFileSync(`${filePath}/payloadData-groups.txt`, dataStringGroups);
    resetStrings();
}


let counter = 0;
let dataStringEvents = ``;
let dataStringPeople = ``;
let dataStringGroups = ``;


function resetStrings() {
    dataStringEvents = ``;
    dataStringPeople = ``;
    dataStringGroups = ``;
}



exports.writeToFileSync = writeToFileSync;