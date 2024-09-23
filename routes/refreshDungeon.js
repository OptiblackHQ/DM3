const express = require('express');
const router = express.Router();
const fs = require('fs').promises;
const path = require('path');
const transformer = require('../controller/transformer');
const refreshLogic = require('../controller/refreshLogic');
const makeFolder = require('../controller/makeFolder');
// tracking
const MixpanelTracker = require('mixpanel');
const analytics = MixpanelTracker.init('51400bd3120a510b90a42bb3932c55f4');
analytics.set_config({ debug: process.env.NODE_ENV.includes('dev') });

const { fork } = require('child_process');


// POST to /refreshDungeon
router.post('/', async function(req, res) {
    let clientId = req.query.uuid || req.body.creator || "unknown"

    if (process.env.NODE_ENV !== 'production') {
        res.send('gotcha!');
    }
    let lastRun = req.query.lastRun
    let dungeonSpec = req.body;
    let dungeonName = dungeonSpec.config.name;
    let nowTime = Date.now().toString();
    let dungeonId = `${stripIllegals(dungeonName)}-${nowTime}`;
    //mp tracking
    analytics.track('dungeon refresh start', {
        distinct_id: clientId,
        env: process.env.NODE_ENV,
        "is server?": true,
        "dungeon name": dungeonName,
        "dungeonId": dungeonId
    })

    //make folders, transform dungeon
    let dungeonDataPath = await makeFolder(dungeonId, dungeonSpec, true);
    let refreshTransform = refreshLogic(dungeonSpec, lastRun);
    let transformedSpec = transformer(refreshTransform, true);

    //kickoff a forked process to create the dungeon data
    try {
        console.log(`!! DUNGEON ${dungeonId} REFRESHING !!`)
        const makeData = fork('./brain/index.js');

        makeData.send({
            command: "makeData",
            folder: dungeonDataPath,
            spec: transformedSpec
        });

        //catch errors
        makeData.on('error', function(err) {
            throw new Error('failed to make data\n' + err);
        });

        makeData.on('message', (msg) => {
            let { command, path, spec } = msg;

            //data is ready... send it off to mp!
            if (command === "complete") {
                makeData.kill();

                const sendData = fork('./controller/sendData.js');
                sendData.send({
                    command: "sendData",
                    dataLocation: path,
                    spec: spec.config
                });

                //catch errors
                sendData.on('error', function(err) {
                    throw new Error('failed to send to mixpanel\n' + err);
                });

                sendData.on('message', async (msg) => {

                    let { command, dataFolder } = msg;
                    //at this point all data is sent; delete it
                    if (command === "complete") {
                        await fs.rmdir(dataFolder, {
                            recursive: true
                        });
                        if (!process.env.NODE_ENV.includes('prod')) {
                            console.log('data deleted');
                        }

                        console.log(`REFRESH COMPLETE FOR ${dungeonId}\n\n\n`);
                        analytics.track('dungeon refresh finish', {
                            distinct_id: clientId,
                            env: process.env.NODE_ENV,
                            "is server?": true,
                            "created reports?": true,
                            "dungeon name": dungeonName,
                            "dungeonId": dungeonId
                        })
                        sendData.kill();
                        //we're done!
                        if (process.env.NODE_ENV === 'production') {
                            res.send('gotcha!');
                        }
                    }
                });

            }
        });
    } catch (e) {
        console.log('uh oh! something went wrong!\nscreenshot the error and post it in #dm3');
        console.log(e);
    }
});


function stripIllegals(string) {
    return string.trim().replace(/[/\\?%*:|"<>]/g, '').replace(/\s+/g, '-');
}


module.exports = router;