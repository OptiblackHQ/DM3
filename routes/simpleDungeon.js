const express = require('express');
const router = express.Router();
const fs = require('fs').promises;
const Chance = require('chance');
const { fork } = require('child_process');
const _ = require('underscore')
const fetch = require('node-fetch')

const transformer = require('../controller/transformer');
const makeFolder = require('../controller/makeFolder');
const makeProject = require('../controller/makeProject.js');
const makeDash = require('../controller/makeDash.js');
const createReports = require('../controller/makeReports.js');

// tracking
const MixpanelTracker = require('mixpanel');
const analytics = MixpanelTracker.init('51400bd3120a510b90a42bb3932c55f4');
analytics.set_config({ debug: process.env.NODE_ENV.includes('dev') });

//yea... i know... sorry
const creds = {
    acct: `dmLite.b8314a.mp-service-account`,
    secret: `0BLPE1wVZbXiQLI6L4juifEwZx1gqwxD`
}


// post to /createDungeon
router.post('/', async function(req, res) {
    const chance = new Chance();
    let user = req.query.uuid || `unknown`;
    let simpleSpec = req.body;
    let useCase = simpleSpec.dmBasicInfo.useCase;

    //tell zapier if there's an opp
    if (simpleSpec?.dmSfdc?.url) {
        let oppId = simpleSpec.dmSfdc.url.split('/').filter(s => s.length === 15 || s.length === 18).filter(id => id.startsWith('006'))[0]
        await fetch(`https://hooks.zapier.com/hooks/catch/626616/brpj4fu/silent/?deal=${oppId}`)
    }

    let simpleTemplate = {
        "config": {
            "name": `${simpleSpec.dmBasicInfo.appName} ${user}`,
            "token": "",
            "secret": "",
            "seed": `${simpleSpec.dmBasicInfo.appName} ${user} ${Math.random()}`,
            "size": "small",
            "algo": "predictablePolly",
            "startDate": simpleSpec.startDate,
            "endDate": simpleSpec.endDate,
            "serviceAcct": "",
            "pass": "",
            "refreshEndDate": "",
            "shouldAutoRefresh": false

        },
        "cohorts": [{
            "meta": {
                "percentPopulation": 100,
                "chaosRate": 5,
                "chanceToChurnEveryDay": 15,
                "chanceToBeSeenEveryDay": 75,
                "cohortName": "All Users",
                "switches": {
                    "hasCampaigns": true,
                    "isWeb": simpleSpec.dmBasicInfo.isWeb,
                    "isiOS": simpleSpec.dmBasicInfo.isIos,
                    "isAndroid": simpleSpec.dmBasicInfo.isAndroid,
                    "hasDefaultEventProps": true,
                    "hasDefaultPeopleProps": true,
                    "isAnon": !simpleSpec.dmBasicInfo.includeProfiles,
                    "isPowerCohort": false
                }
            },
            "randomEvents": {
                "meta": {
                    "chaosRate": chance.integer({ min: 5, max: 50 }),
                    "dailyChance": chance.integer({ min: 50, max: 80 })
                },
                "events": []
            },
            "peopleProps": [],
            "globalProps": [],
            "eventFlows": [],
        }],
        "eventPool": null
    }

    //fill in first time, random events
    let { random, firstTime } = simpleSpec.dmSimpleEvents;
    for (const event of random) {
        let randomEvent = {
            "meta": { "frequency": chance.integer({ min: 100, max: 800 }) },
            "eventName": event
        }
        simpleTemplate.cohorts[0].randomEvents.events.push(randomEvent);
    }

    let firstTimeTemplate = {
        "meta": {
            "targetConversion": chance.integer({ min: 40, max: 70 }),
            "chaosRate": chance.integer({ min: 10, max: 42 }),
            "isFirstTime": true,
            "flowName": "aquire",
            "looseOrder": false,
            "looseStepsValue": "5",
            "averageJourneyTime": "10"
        },
        "events": [],
        "superProps": []
    }
    for (const event of firstTime) {
        let eventTemplate = {
            "eventName": event,
            "meta": { "frequency": "1" }
        }

        firstTimeTemplate.events.push(eventTemplate)
    }
    simpleTemplate.cohorts[0].eventFlows = [firstTimeTemplate];

    //fill in global props
    let globalProps = simpleSpec.dmSimpleProps;
    for (let key in globalProps) {
        let propTemplate = {
            "propName": key,
            "dataType": "string",
            "values": []
        }
        for (let propValue of globalProps[key]) {
            propTemplate.values.push({ "value": propValue, "frequency": chance.integer({ min: 18, max: 75 }) })
        }
        simpleTemplate.cohorts[0].globalProps.push(propTemplate);
    }

    //create project; fill in key and secret
    let createdProj = await makeProject(creds, `${simpleSpec.dmBasicInfo.appName} ${user} #${chance.integer({min: 1, max: 100})}`, simpleSpec.dmBasicInfo.appName);
    let keys = createdProj.projectCreated.results
    simpleTemplate.config.token = keys.token
    simpleTemplate.config.secret = keys.api_secret

    // if (process.env.NODE_ENV !== 'production') {
    //     res.send(`https://mixpanel.com/project/${keys.id}`);
    // }

    //go dungeonerring
    let dungeonSpec = simpleTemplate;
    let dungeonName = dungeonSpec.config.name;
    let nowTime = Date.now().toString();
    let dungeonId = `${stripIllegals(dungeonName)}-${nowTime}`;
    let dungeonDataPath = await makeFolder(dungeonId, dungeonSpec);
    let transformedSpec = transformer(dungeonSpec);
    analytics.track('dungeon start', { distinct_id: user, env: process.env.NODE_ENV, "is server?": true, "mode": "simple" })
    //hardcode 2000 users
    //transformedSpec.cohorts[0].meta.numberOfUsers = 2000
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
                    //at this point all data is sent; delete it
                    if (command === "complete") {
                        await fs.rm(dataFolder, {
                            recursive: true
                        });

                        await fs.rm(path.mainFolder, {
                            recursive: true
                        });

                        if (!process.env.NODE_ENV.includes('prod')) {
                            console.log('data deleted');
                        }
                        console.log('dungeon simulation complete!\n\n\n');
                        analytics.track('dungeon finish', { distinct_id: user, env: process.env.NODE_ENV, "is server?": true })
                        sendData.kill();

                        //tell the controller to make more reports
                        let stuffCreated;
                        try {
                            stuffCreated = await makeDashAndReports(creds, keys, simpleSpec, createdProj);
                            analytics.track('simple reports created', { distinct_id: user, env: process.env.NODE_ENV, "is server?": true });
                            let slackWebhook = `https://hooks.zapier.com/hooks/catch/626616/oj8vqz9?project=${keys.id}&workspace=${stuffCreated.workspaceId}&creator=${user}&dungeonName=${simpleSpec.dmBasicInfo.appName}`;
                            let slackResponse = await fetch(encodeURI(slackWebhook)).then(res => res.text()).then(function() {
                                analytics.track('slack notif', {
                                    distinct_id: user,
                                    env: process.env.NODE_ENV,
                                    "is server?": true
                                })
                            });
                        } catch (e) {
                            console.error(`simple reports failed`)
                            console.error(e)
                        }
                        //link 'em to the project
                        res.send(`https://mixpanel.com/project/${keys.id}`);


                    }
                });

            }
        });
    } catch (e) {
        console.log('uh oh! something went wrong!\nscreenshot the error and post it in #dm3');
        console.log(e);
    }
});


async function makeDashAndReports(creds, keys, simpleSpec, createdProj) {
    let { random, firstTime } = simpleSpec.dmSimpleEvents;
    let globalProps = simpleSpec.dmSimpleProps;
    //create dashboard
    let createDash = await makeDash(creds, keys.id, simpleSpec.dmBasicInfo.appName);
    let { workspaceId, dashId } = createDash.ids;

    let appName = capitalize(simpleSpec.dmBasicInfo.appName)
    //make standard cohorts
    let powerUsers = (await createReports.makeStandardCohort(creds, workspaceId, createdProj, `💪 Power Users`, 30, 3))
    let engagedUsers = (await createReports.makeStandardCohort(creds, workspaceId, createdProj, `👨‍💻️ Engaged Users`, 5, 7))
    let churnedUsers = (await createReports.makeStandardCohort(creds, workspaceId, createdProj, `👤 Churned Users`, 0, 21, "is equal to"))


    let cohorts = [
        { name: `💪 Power Users`, id: powerUsers.id },
        { name: `👨‍💻️ Engaged Users`, id: engagedUsers.id },
        { name: `👤 Churned Users`, id: churnedUsers.id }
    ]

    //make some reports!

    let onboardFunnel = (await createReports.makeFunnelsReport(
        creds,
        workspaceId,
        dashId,
        firstTime,
        `Acquisition`,
        `how ${appName} aquires new users`,
        8,
        30,
        "day",
        "hour"));
    
    let cohortsOverTime = (await createReports.makeCohortsOverTime(
        creds,
        workspaceId,
        dashId,
        cohorts,
        `Behavorial Cohorts`,
        `key populations of users over time`))

    let dauQuery = (await createReports.makeInsightsReport(
        creds,
        workspaceId,
        dashId,
        undefined,
        `Daily Active Users`,
        `# of daily active users on ${appName}`,
        `unique`));

    let sessions = (await createReports.makeInsightsReport(
        creds,
        workspaceId,
        dashId,
        ["$session_start"],
        `Sessions`,
        `mixpanel sessions are calculated at query time!`,
        `total`))

    let retention = (await createReports.makeRetentionReport(
        creds,
        workspaceId,
        dashId,
        random,
        `Retention`,
        `what are the stickiest features features on ${appName}?`,
        undefined))


    let randomSubset = getThreeOrLess(_.shuffle(random))
    let flows = (await createReports.makeFlowsReport(creds,
        workspaceId,
        dashId,
        randomSubset,
        `User Journeys`,
        `how do ${appName}'s end-users move through the app?`))

    let allBehaviors = (await createReports.makeInsightsReport(creds,
        workspaceId,
        dashId,
        random,
        `Engagement Metrics`,
        `key behaviors for ${appName}'s end-users`,
        `total`))
    
    let profilesSeg = (await createReports.makeProfilesReport(creds,
        workspaceId,
        dashId,
        `utm_source`,
        `User Segementation`,
        `grouping users aquisition channels for any touch`
    ))

    let reports = { dauQuery, sessions, allBehaviors, retention, onboardFunnel, workspaceId, dashId, flows, cohortsOverTime, profilesSeg }

    return reports;
}

function stripIllegals(string) {
    return string.trim().replace(/[/\\?%*:|"<>]/g, '').replace(/\s+/g, '-');
}


function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
}

function getThreeOrLess(arr) {
    let newArr = [];
    let iterations = 1
    while (iterations <= 3 && arr.length > 0) {
        newArr.push(arr.pop())
        iterations++
    }
    return newArr
}



module.exports = router;