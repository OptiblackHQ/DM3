const writeLineToFile = require('./writeToFile.js').writeToFileSync;
const getTime = require('./time.js').getNextTimeStamp;
const getProp = require('./propertyTypes').returnChosenPropValues;
const Chance = require('chance');
const chance = new Chance();


function doEvents(eventFlow, superProps, startDate, numEvents, userBornTime) {
    let lastTime;

    if (!isNaN(startDate)) {
        lastTime = getTime(null, startDate, null, null) + 1;
    } else {
        lastTime = getTime(startDate, null, userBornTime, null) + 1;
    }


    for (let i = 0; i < numEvents; i++) {
        let eventProps = {};

        if (eventFlow[i].properties) {
            //iterate over all event props and pick one for each
            eventFlow[i].properties.forEach(function(prop) {
                let chosenValue = getProp(prop.dataType, prop.values);
                eventProps[prop.propName] = chosenValue;
            });
        }


        let eventPayload = {
            "event": eventFlow[i].eventName,
            "properties": {
                ...superProps,
                ...eventProps,
                "time": lastTime,
                "token": spec.config.token
            }
        };

        //update last time for the next cycle
        let meta = [];
        try {
            meta = eventFlow
                .filter(event => event.eventName === eventPayload.event)
                .filter(event => event.meta.averageDurationForNextEvent)
                .map(event => event.meta.averageDurationForNextEvent)
        } catch (e) {
            //averageDuration wasn't available
        }
        if (meta.length > 0) {
            let flowAddTime = chance.pickone(meta)
            lastTime = getTime(null, lastTime, null, flowAddTime);
        } else {
            lastTime = getTime(null, lastTime, null);
        }

        //write the value to a file
        writeLineToFile(eventPayload, 'events');

    }

    return lastTime;
}


exports.doEvents = doEvents;