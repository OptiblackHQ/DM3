const express = require('express');
const router = express.Router();
const fs = require('fs').promises;
const path = require('path');
const transformer = require('../controller/transformer');
const makeFolder = require('../controller/makeFolder');
const createReports = require('../controller/advancedReports');
const makeDash = require('../controller/makeDash');
const getIds = require('../controller/getIds');
const fetch = require('node-fetch');
const dayjs = require('dayjs');

// tracking
const MixpanelTracker = require('mixpanel');
const analytics = MixpanelTracker.init('51400bd3120a510b90a42bb3932c55f4');
analytics.set_config({ debug: process.env.NODE_ENV.includes('dev') });

const { fork } = require('child_process');




// POST to /createDungeon
router.post('/', async function(req, res) {
    let clientId = req.query.uuid || "unknown"
    analytics.track('dungeon start', { distinct_id: clientId, env: process.env.NODE_ENV, "is server?": true })

    let dungeonSpec = req.body;
    let dungeonName = dungeonSpec.config.name;
    let nowTime = Date.now().toString();
    let dungeonId = `${stripIllegals(dungeonName)}-${nowTime}`;
    let dungeonDataPath = await makeFolder(dungeonId, dungeonSpec);
    let transformedSpec = transformer(dungeonSpec);

    //kickoff a forked process to create the dungeon data
    try {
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

                    if (transformedSpec.config.shouldAutoRefresh) {
                        //tell zapier to refresh dungeon later
                        console.log(`setting auto refresh schedule for ${transformedSpec.config.name}`)
                        let dungeonRefreshResponse = fetch(`https://hooks.zapier.com/hooks/catch/626616/bte7he6/`, {
                                method: 'POST',
                                body: JSON.stringify({
                                    now: dayjs().format('YYYY-MM-DD'),
                                    dungeonName: dungeonId,
                                    expiryData: transformedSpec.config.refreshEndDate,
                                    who: transformedSpec.creator
                                }),
                                headers: { 'Content-Type': 'application/json' }
                            }).then(res => res.json())
                            .then((json) => {
                                //swallow
                            });
                    }

                    //at this point all data is sent; delete it
                    if (command === "complete") {
                        try {
                            await fs.rm(dataFolder, {
                                recursive: true
                            });

                            await fs.rm(path.mainFolder, {
                                recursive: true
                            });
                        } catch (e) {
                            console.error(`could not remove data`)
                            console.error(e.message)
                        }
                        console.log('dungeon simulation complete!');
                        analytics.track('dungeon finish', { distinct_id: clientId, env: process.env.NODE_ENV, "is server?": true })
                        sendData.kill();

                        //if there are no service accts; end here
                        if (!dungeonSpec.config.serviceAcct || !dungeonSpec.config.pass) {
                            console.log(`done!\n\n\n`)
                            res.send('gotcha!');
                        } else {
                            let creds = {
                                acct: dungeonSpec.config.serviceAcct,
                                secret: dungeonSpec.config.pass
                            }
                            let ids = await getIds(creds, dungeonSpec.config.token)
                            let createdDash = await makeDash(creds, ids.projectId, dungeonSpec.config.name, ids.workspaceId);
                            ids.dashId = createdDash.ids.dashId
                            ids.creator = dungeonSpec.creator
                            let createdReports = await createReports(creds, ids, dungeonSpec.cohorts, dungeonSpec.config.name);
                            let slackWebhook = `https://hooks.zapier.com/hooks/catch/626616/oj8vqz9?project=${ids.projectId}&workspace=${ids.workspaceId}&creator=${clientId}&dungeonName=${dungeonSpec.config.name}`;
                            let slackResponse = await fetch(encodeURI(slackWebhook)).then(res => res.text()).then(function() {
                                analytics.track('slack notif', {
                                    distinct_id: clientId,
                                    env: process.env.NODE_ENV,
                                    "is server?": true
                                })
                            });
                            console.log(`done!\n\n\n`)
                            res.send(`https://mixpanel.com/project/${ids.projectId}`);
                        }

                    }
                });

            }
        });
    } catch (e) {
        console.log('uh oh! something went wrong!\nscreenshot the error and post it in #dm3');
        console.log(e);
        res.send('shit.');
    }
});


function stripIllegals(string) {
    return string.trim().replace(/[/\\?%*:|"<>]/g, '').replace(/\s+/g, '-');
}


module.exports = router;