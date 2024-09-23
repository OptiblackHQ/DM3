const getProp = require('./propertyTypes').returnChosenPropValues;
const getGroupProp = require('./propertyTypes').groupProps;
const _ = require('underscore');
const getDefaultProps = require('./eventProps').makeDefaultProps;
const doEvents = require('./events.js').doEvents;
// const Chance = require('chance');


function doAFlow(eventFlows = [], user, startDate, useDefaultProps, isWeb, isiOS, isAndroid, groups, userBornTime, globalEventProps = []) {
    // const chance = new Chance();

    //choose a random flow 
    let flowChosen = chance.pickone(eventFlows);

    //get default event props
    let defaultEventProps;
    if (useDefaultProps) {
        defaultEventProps = getDefaultProps(isWeb, isiOS, isAndroid, "event");

    } else {
        defaultEventProps = {};
    }

    //add in global event props
    if (globalEventProps.length > 0) {
        globalEventProps.forEach((prop) => {
            let propName = prop.propName;
            let chosenValue = getProp(prop.dataType, prop.values, prop);
            defaultEventProps[propName] = chosenValue;
        })
    }

    //choose super props
    let superProps = {};
    let metaSuperProps = [];

    flowChosen.superProps.forEach(function(superProp) {

        let propName = superProp.propName;
        let chosenValue = getProp(superProp.dataType, superProp.values, superProp);

        metaSuperProps.push(superProp.values[_.findIndex(superProp.values, (item) => {
            return item.value === chosenValue;
        })]);
        superProps[propName] = chosenValue;
    });


    let groupEventProps;

    //get all group props
    if (groups) {
        groups.forEach(function(group) {
            let chosenGroup = getGroupProp(group.groupKey, group.groupValues.min, group.groupValues.max);
            groupEventProps = {
                ...groupEventProps,
                ...chosenGroup
            };
        });
    } else {
        groupEventProps = {};
    }


    //mixin super, default, and groups
    let allAddedProps = {
        ...defaultEventProps,
        ...groupEventProps,
        ...superProps,
        ...user
    };

    //get values for decision-making
    let willCompleteFlow;
    let howManyEventsToPreform;
    let flowTargetConversion;
    let flowChaosRate;

    //attempt to use superProps Conversation 60% of the time
    let d100ForSuperVsFlow = chance.d100();
    if (d100ForSuperVsFlow >= 40) {
        try {
            flowTargetConversion = chance.pickone(metaSuperProps).targetConversion;
            flowChaosRate = chance.pickone(metaSuperProps).chaosRate;
        } catch (e) {
            flowTargetConversion = flowChosen.meta.targetConversion;
            flowChaosRate = flowChosen.meta.chaosRate;
        }
    }

    //the rest of the time use the flowChosen conversion
    else {
        flowTargetConversion = flowChosen.meta.targetConversion;
        flowChaosRate = flowChosen.meta.chaosRate;
    }

    //calculate probability that they will convert
    let d100 = chance.d100();

    if (d100 <= flowTargetConversion + chance.getInteger({
            min: (-1 * flowChaosRate),
            max: flowChaosRate
        })) {
        willCompleteFlow = true;
        howManyEventsToPreform = flowChosen.events.length;
    } else {
        willCompleteFlow = false;
        howManyEventsToPreform = chance.getInteger({
            min: 1,
            max: flowChosen.events.length - 1
        });
    }

    //execute the flow, append event props
    let lastEventPreformed = doEvents(flowChosen.events, allAddedProps, startDate, howManyEventsToPreform, userBornTime);


    //if retained, return true
    if (willCompleteFlow) {
        return {
            retained: true,
            lastTime: lastEventPreformed
        };
    } else {
        return {
            retained: false,
            lastTime: lastEventPreformed
        };
    }

}


exports.main = doAFlow;