const fetch = require('node-fetch');
const Chance = require('chance');
const dayjs = require('dayjs');
const { URLSearchParams } = require('url');
const createReports = require('../controller/makeReports.js')
const _ = require('underscore')
const MixpanelTracker = require('mixpanel');
const analytics = MixpanelTracker.init('51400bd3120a510b90a42bb3932c55f4');
analytics.set_config({
    debug: process.env.NODE_ENV.includes('dev')
});

async function main(creds, ids, cohorts, appName = `the app`) {
	const chance = new Chance();
    const { orgId, projectId, workspaceId, dashId, creator } = ids

    //create cohorts as true cohorts
    const cohortIds = [];
    for (const cohort of cohorts) {
        let cohortName = cohort.meta.cohortName;
        let cohortCreated = await createReports.makeDMCohort(creds, workspaceId, cohortName)
        try {
            cohortIds.push({ name: cohortCreated.results.name, id: cohortCreated.results.id })
        } catch (e) {}
    }

    //make lexicon tags
    try {
        let lexiconTags = await createReports.makeLexiconTags(creds, workspaceId, cohorts)
    } catch (e) {}

    //find groups of events
    let randomEvents;
	let engageMetrics
    let goalMetrics;
    let optimizationMetrics;
    try {
        randomEvents = _.uniq(cohorts.map(cohort => cohort.randomEvents.events).flat().map(ev => ev.eventName))
    } catch (e) {
        randomEvents = Array.from(new Set(cohorts.map(cohort => cohort.eventFlows).flat().map(flow => flow.events.map(e => e.eventName)).flat()))        
    }
	engageMetrics = chance.pickset(randomEvents, chance.integer({min: 1, max: randomEvents.length}))
	goalMetrics = chance.pickset(randomEvents, chance.integer({min: 1, max: randomEvents.length}))
	optimizationMetrics = chance.pickset(randomEvents, chance.integer({min: 1, max: randomEvents.length}))
    appName = capitalize(appName)

    //make these reports for everything
    let dauQuery = (await createReports.makeInsightsReport(
        creds,
        workspaceId,
        dashId,
        undefined,
        `Daily Active Users`,
        `# of daily active users on ${appName}`,
        `unique`))

    let sessions = (await createReports.makeInsightsReport(
        creds,
        workspaceId,
        dashId,
        ["$session_start"],
        `${appName} Sessions`,
        `mixpanel sessions are calculated at query time!`,
        `total`))

    let engageBehaviors = (await createReports.makeInsightsReport(
        creds,
        workspaceId,
        dashId,
        engageMetrics,
        `Engagement Metrics`,
        `key behaviors for ${appName}'s end-users`,
        `total`))

    let optimizeBehaviors = (await createReports.makeInsightsReport(
        creds,
        workspaceId,
        dashId,
        optimizationMetrics,
        `Optimization Metrics`,
        `leading indicators for ${appName}`,
        `total`))

    let goalBehaviors = (await createReports.makeInsightsReport(
        creds,
        workspaceId,
        dashId,
        goalMetrics,
        `Goal Metrics`,
        `lagging indicators for ${appName}`,
        `total`))

    let retention = (await createReports.makeRetentionReport(
        creds,
        workspaceId,
        dashId,
        randomEvents,
        `Retention`,
        `what are the stickiest features features on ${appName}?`,
        undefined))

    //figure out funnels to make and make them
    let allFlows = Array.from(new Set(cohorts.filter(cohort => cohort.eventFlows).map(cohort => cohort.eventFlows).flat()));
    let firstTimeFlows = allFlows.filter(flow => flow.meta.isFirstTime).map(flow => flow.events.map(e => e.eventName));
    firstTimeFlows = deDupeDeep(firstTimeFlows);
    let explicitOrderFlows = allFlows.filter(flow => !flow.meta.isFirstTime && !flow.meta.isRandomFlow).map(flow => flow.events.map(e => e.eventName)).map(listOfEv => Array.from(new Set(listOfEv)));
    explicitOrderFlows = deDupeDeep(explicitOrderFlows);
    const flowsToMakeFunnels = [...firstTimeFlows, ...explicitOrderFlows];
    let allFunnels = [];
    for (const flowEvents of flowsToMakeFunnels) {
        let ogFlow = _.find(allFlows, (flow) => _.isEqual(flow.events.map(e => e.eventName), flowEvents));
        let isLoose;
        let conversionInterval;
        let conversionUnit;
        let title;
        let desc;
        try {
            isLoose = ogFlow.meta.looseOrder;
            title = `${capitalize(ogFlow.meta.flowName)} funnel`;
            desc = `how do users of ${appName} ${capitalize(ogFlow.meta.flowName)} over time?`;
            ({ conversionInterval, conversionUnit } = getTimeValues(ogFlow));
        } catch (e) {
            title = `${flowEvents[0]} funnel`
            desc = `conversion from ${flowEvents[0]} to ${flowEvents[flowEvents.length-1]}`
        }

        let funnelCreated = (await createReports.makeFunnelsReport(
            creds,
            workspaceId,
            dashId,
            flowEvents,
            title,
            desc,
            conversionInterval,
            3,
            "month",
            conversionUnit,
            isLoose))?.results?.id

        allFunnels.push(funnelCreated)
    }

    analytics.track('advanced reports created', { distinct_id: creator, env: process.env.NODE_ENV, "is server?": true })
    console.log('reports created\n\n\n')
    let results = {
        dauQuery,
        sessions,
        engageBehaviors,
		optimizeBehaviors,
		goalBehaviors,
        retention,
        allFunnels
    }
    return results
}

//maybe implement this at some point
function getLooseOrder(funnel) {
    let uiOptionsForLooseSteps = {
        1: `first step anchored`,
        2: `middle step anchored`,
        3: `last step anchored`,
        4: `first & last anchored`,
        5: `no steps anchored`
    }
}

function getTimeValues(funnel) {
    let timeMappingFromUI = {
        1: `2 minute`,
        2: `5 minute`,
        3: `10 minute`,
        4: `20 minute`,
        5: `30 minute`,
        6: `1 hour`,
        7: `2 hour`,
        8: `4 hour`,
        9: `6 hour`,
        10: `8 hour`,
        11: `12 hour`,
        12: `1 day`,
        13: `2 day`,
        14: `5 day`,
        15: `7 day`,
        16: `10 day`,
        17: `14 day`,
        18: `20 day`,
        19: `25 day`,
        20: `30 day`
    }
    let averageTime = timeMappingFromUI[funnel.meta.averageJourneyTime];
    let conversionInterval = Number(averageTime.split(" ")[0]);
    let conversionUnit = averageTime.split(" ")[1]
    let muliplier;
    if (conversionUnit === "minute") {
        muliplier = .42
    } else if (conversionUnit === "hour") {
        muliplier = .27
    } else if (conversionUnit === "day") {
        muliplier = .13
    } else {
        muliplier = .25
    }

    conversionInterval = Math.round(conversionInterval + (conversionInterval * muliplier));
    return {
        conversionInterval,
        conversionUnit
    }

}


function deDupeDeep(arrayOfThings) {
    return Array.from(new Set(arrayOfThings.map(JSON.stringify))).map(JSON.parse)
    //another way: https://stackoverflow.com/a/56757215/4808195
    //[].filter((v, i, a) => a.findIndex(t => (t.funnelName === v.funnelName)) === i);
}

function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
}

module.exports = main;






// // function escapeDoubleQuotes(str) {
// //     return str.replace(/\\([\s\S])|(")/g, "\\$1$2"); // thanks @slevithan!
// // }

// // function objectFilter(obj, predicate) {
// //     let result = {},
// //         key;
// //     for (key in obj) {
// //         if (obj.hasOwnProperty(key) && !predicate(obj[key])) {
// //             result[key] = obj[key];
// //         }
// //     }

// //     return result;
// // }




// module.exports = main