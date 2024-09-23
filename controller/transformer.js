const Chance = require('chance');
const days = require('dayjs');
const companyList = require('./companies.js');
const _ = require('underscore');

function transformDungeon(dungeonSpec, isRefresh = false) {
    //seed chance with... the seed!
    const chance = new Chance(dungeonSpec.config.seed);

    //make sure chance never has a min greater than a max
    chance.getInteger = function(obj) {
        let nums = [obj.min, obj.max];
        let sorted = nums.sort(function(a, b) {
            return a - b;
        });
        return chance.integer({
            min: sorted[0],
            max: sorted[1]
        });
    };

    //copy the spec
    const completeSpec = JSON.parse(JSON.stringify(dungeonSpec))

    //start date config
    const dateFormat = `YYYY-MM-DD`;
    const globalStartDate = days(completeSpec.config.startDate);

    //size mappping config
    const sizeMap = {
        "small": 1000,
        "medium": 5000,
        "large": 10000,
        "huge": 25000,

        //use with caution!
        "extreme": 100000,
        "ridiculous": 1000000
    };
    let maxCohortSize = sizeMap[completeSpec.config.size];

    //
    if (isRefresh) {
        maxCohortSize = Math.floor(maxCohortSize / chance.getInteger({ min: 1, max: 5 }));
        // //50% of the time, make more users!
        // if (chance.bool()) {
        //     maxCohortSize = Math.floor(maxCohortSize / chance.floating({ min: .5, max: .9 }));
        // }
    }

    //for every cohort
    completeSpec.cohorts.forEach((cohort) => {
        if (!cohort.meta.firstUserDate) {
            //set a start date
            cohort.meta.firstUserDate = globalStartDate.add(chance.integer({
                min: 0,
                max: 2
            }), 'day').format(dateFormat);
        }

		else {
			cohort.meta.firstUserDate = days(cohort.meta.firstUserDate).format(dateFormat)
		}

        //set a population
        cohort.meta.numberOfUsers = Math.floor((cohort.meta.percentPopulation * 0.01) * maxCohortSize);

        //turn all integer strings into numbers
        iterateAllValuesTurnToIntegers(cohort);

        //make sure every cohort has event flows (even if it's empty)
        if (!cohort.eventFlows) {
            cohort.eventFlows = [];
        }

        //buckets to collect various permutations for loose order + repeats
        let allPossibleCombinationsOfRepeatSteps = [];
        let allPossibleCombinationsOfLooseOrder = [];
        let extraCopiesOfNormalFlows = [];


        //REPEAT STEPS
        for (let eventFlow of cohort.eventFlows) {
            try {
                let doRepeatsExistsInFlow = eventFlow.events.some((event) => event.meta.frequency > 1)
                if (doRepeatsExistsInFlow) {
                    //push a copy of the original 
                    eventFlow.meta.containRepeats = true
                    let eventFlowOriginalCopy = Object.assign({}, eventFlow);
                    allPossibleCombinationsOfRepeatSteps.push(eventFlowOriginalCopy);
                    let mapOfRepeats = eventFlow.events.map(event => {
                        let mapObj = {
                            [event.eventName]: event.meta.frequency
                        }
                        return mapObj;
                    });

                    _.times(chance.getInteger({ min: 10, max: 25 }), () => {
                        let flow = JSON.parse(JSON.stringify(eventFlowOriginalCopy));
                        let allEvents = Object.assign([], flow.events);
                        let collectedEvents = [];
                        //move through the mapping of duplicates and build a new flow
                        for (let [index, eventAndFreq] of mapOfRepeats.entries()) {
                            let eventName = Object.keys(eventAndFreq)[0];
                            let eventFrequency = eventAndFreq[eventName];
                            let targetEventTopCopy = allEvents.filter((event) => event.eventName === eventName)[0]
                            _.times(chance.getInteger({ min: 1, max: eventFrequency }), () => {
                                collectedEvents.push(targetEventTopCopy)
                            })

                        }
                        flow.events = collectedEvents;

                        //tweak chaos rate and conversion a bit for each iteration
                        flow.meta.chaosRate = Math.abs(eventFlowOriginalCopy.meta.chaosRate + Math.round(chance.normal({ mean: 8, dev: 17 })));
                        flow.meta.targetConversion = Math.abs(eventFlowOriginalCopy.meta.chaosRate + Math.round(chance.normal({ mean: 30, dev: 17 })));



                        allPossibleCombinationsOfRepeatSteps.push(Object.assign({}, flow));

                    })

                } else {
                    //no op
                    eventFlow.meta.containRepeats = false
                }
            } catch (e) {
                console.log(`error with repeat steps!`)
                console.log(e)
            }
        }

        //LOOSE ORDER
        for (let eventFlow of cohort.eventFlows) {
            if (eventFlow.meta.looseOrder) {
                eventFlow.meta.containsLooseOrder = true;
                //put at least one flow in the original order
                allPossibleCombinationsOfLooseOrder.push(Object.assign({}, eventFlow));
                let uiOptionsForLooseSteps = {
                    1: `first step anchored`,
                    2: `middle step anchored`,
                    3: `last step anchored`,
                    4: `first & last anchored`,
                    5: `no steps anchored`
                }
                let looseStepCase = uiOptionsForLooseSteps[eventFlow.meta.looseStepsValue];
                let pureCopy = Object.assign([], eventFlow.events);

                _.times(chance.getInteger({ min: 10, max: 25 }), () => {
                    //create a copy of the events to do permutations on
                    let eventFlowCopy = JSON.parse(JSON.stringify(eventFlow))
                    let flowCopy = Object.assign([], pureCopy);
                    let anchorSteps;
                    let spliceIndex;
                    switch (looseStepCase) {
                        case `first step anchored`:
                            anchorSteps = flowCopy.shift();
                            spliceIndex = 0
                            break;
                        case `middle step anchored`:
                            let middleIndex = Math.round(median(flowCopy.length));
                            anchorSteps = flowCopy[middleIndex];
                            flowCopy.splice(middleIndex, 1);
                            spliceIndex = middleIndex;
                            break;
                        case `last step anchored`:
                            anchorSteps = flowCopy.pop();
                            spliceIndex = flowCopy.length
                            break;
                        case `first & last anchored`:
                            anchorSteps = [flowCopy.shift(), flowCopy.pop()]
                            spliceIndex = [0, flowCopy.length + 1]
                            break;
                        case `no steps anchored`:
                            anchorSteps = null;
                            spliceIndex = null;
                            break;

                        default:
                            console.log(`error with loose steps!`)
                    }
                    let otherSteps = flowCopy;

                    let shuffledFlow = _.shuffle(otherSteps);
                    //put the anchor steps back in
                    if (Array.isArray(anchorSteps)) {
                        shuffledFlow.splice(spliceIndex[0], 0, anchorSteps[0]);
                        shuffledFlow.splice(spliceIndex[1], 0, anchorSteps[1]);
                    } else if (anchorSteps) {
                        shuffledFlow.splice(spliceIndex, 0, anchorSteps);
                    }
                    eventFlowCopy.events = shuffledFlow;

                    //tweak chaos rate and conversion a bit for each iteration
                    eventFlowCopy.meta.chaosRate = Math.abs(eventFlowCopy.meta.chaosRate + Math.round(chance.normal({ mean: 8, dev: 17 })));
                    eventFlowCopy.meta.targetConversion = Math.abs(eventFlowCopy.meta.chaosRate + Math.round(chance.normal({ mean: 30, dev: 17 })));

                    allPossibleCombinationsOfLooseOrder.push(Object.assign({}, eventFlowCopy));
                })
            }
            //no changes to strict order flows, make a bunch of extra copies too!
            else {
                eventFlow.meta.containsLooseOrder = false;
            }
        }

        //create extra copies of non-loose orders AND non-repeats
        for (let eventFlow of cohort.eventFlows) {
            if (!eventFlow.meta.containRepeats && !eventFlow.meta.containsLooseOrder)
                _.times(chance.getInteger({ min: 10, max: 25 }), () => {
                    extraCopiesOfNormalFlows.push(eventFlow);
                })
        }

        cohort.eventFlows = [
            ...allPossibleCombinationsOfRepeatSteps,
            ...allPossibleCombinationsOfLooseOrder,
            ...extraCopiesOfNormalFlows
        ];

        //TIME BUCKETS
        let timeMappingFromUI = {
            1: 120, //`2 min`,
            2: 300, //`5 min`,
            3: 600, //`10 min`,
            4: 1200, //`20 min`,
            5: 1800, //`30 min`,
            6: 3600, //`1 hour`,
            7: 7200, //`2 hours`,
            8: 14400, //`4 hours`,
            9: 21600, //`6 hours`,
            10: 28800, //`8 hours`,
            11: 43200, //`12 hours`,
            12: 86400, //`1 day`,
            13: 172800, //`2 days`,
            14: 432000, //`5 days`,
            15: 604800, //`7 days`,
            16: 864000, //`10 days`,
            17: 1210000, //`14 days`,
            18: 1728000, //`20 days`,
            19: 2160000, //`25 days`,
            20: 2592000 //`30 days`
        }
        for (let eventFlow of cohort.eventFlows) {
            try {
                //calculate per step seconds
                let avgTotalTimeEntireJourney = timeMappingFromUI[eventFlow.meta.averageJourneyTime];
                let journeyNumSteps = eventFlow.events.length

                // for generated flows, tweak the timing a bit
                if (eventFlow.meta.containsLooseOrder || eventFlow.meta.containRepeats) {
                    let oneTenthTotalTime = Math.round(avgTotalTimeEntireJourney / 10);
                    let oneFifthTotalTime = Math.round(avgTotalTimeEntireJourney / 5);
                    let randomTimeInBetween = chance.getInteger({ min: oneTenthTotalTime, max: oneFifthTotalTime });
                    let addOrSubtract = chance.bool() ? 1 : -1
                    avgTotalTimeEntireJourney = Math.abs(avgTotalTimeEntireJourney + (addOrSubtract * randomTimeInBetween))
                }

                eventFlow.meta.avgTotalTimeEntireJourneySecs = avgTotalTimeEntireJourney;
                let perStepAverageSeconds = Math.round(avgTotalTimeEntireJourney / journeyNumSteps)
                let oneTwentithStepTime = Math.round(avgTotalTimeEntireJourney / 20);
                let oneTenthStepTime = Math.round(avgTotalTimeEntireJourney / 10);

                //put per step seconds on each event
                for (let event of eventFlow.events) {
                    //25% of the time, tweak step time
                    if (chance.bool({ likelihood: 75 })) {
                        let addOrSubtract = chance.bool() ? 1 : -1
                        let randomInBetween = chance.getInteger({ min: oneTwentithStepTime, max: oneTenthStepTime });
                        event.meta.averageDurationForNextEvent = Math.abs(perStepAverageSeconds + (addOrSubtract * randomInBetween));
                    } else {
                        event.meta.averageDurationForNextEvent = perStepAverageSeconds;
                    }

                }

            } catch (e) {
                console.log('error deriving journey time');
                console.log(e);
            }
        }

        //make flows from random events
        if (cohort.randomEvents) {
            makeFlowsFromRandom(cohort, chance);
            makeFlowsFromRandom(cohort, chance, true);
            makeFlowsFromRandom(cohort, chance, true);
        }

        //add in super prop targetConversion and chaosRate for non-numeric values
        if (cohort.eventFlows) {
            superPropSpecificConversion(cohort, chance);
        }


        if (cohort.peopleProps) {
            //add $created for user props
            make$CreatedAnd$LastSeenProp(cohort.peopleProps, globalStartDate);
        }

        if (cohort.groups) {
            cohort.groups.forEach((group) => {
                //add $created for group props  
                make$CreatedAnd$LastSeenProp(group.groupProfileProps, globalStartDate);

                //created all possible $name values for group props
                makePossibleGroup$Names(group, group.group$NameSelection, chance);
            });

        }


    });



    return completeSpec;
}


//helpers
//these are poor implementations as they all mutate the objects passed to them
//and dont return a damn thing 
function makeFlowsFromRandom(cohort, chance, gatherAllRandom = false) {

    let flowTemplate = {
        meta: {
            targetConversion: cohort.randomEvents.meta.dailyChance,
            chaosRate: cohort.randomEvents.meta.chaosRate,
            isFirstTime: false,
            isRandomFlow: true,
            hasAllRandoms: gatherAllRandom,
            flowName: ``
        },
        superProps: []
    };

    //make a random flow, a random number of times
    const randomChance = new Chance(Math.random());

    //gather all random makes sure we use all the random events at least once
    if (gatherAllRandom) {
        let templateCopy = JSON.parse(JSON.stringify(flowTemplate));
        let randomFlow = makeSingleRandomFlow(templateCopy, cohort, randomChance, gatherAllRandom);
        cohort.eventFlows.push(randomFlow);

    } else {
        const numTimes = randomChance.d20() - randomChance.d4();

        for (let i = 0; i < numTimes; i++) {
            let templateCopy = JSON.parse(JSON.stringify(flowTemplate));
            let randomFlow = makeSingleRandomFlow(templateCopy, cohort, randomChance);
            cohort.eventFlows.push(randomFlow);


        }
    }

}


function makeSingleRandomFlow(flowTemplate, cohort, chance, gatherAllRandom = false) {
    //gahhh chance
    chance.getInteger = function(obj) {
        let nums = [obj.min, obj.max];
        let sorted = nums.sort(function(a, b) {
            return a - b;
        });
        return chance.integer({
            min: sorted[0],
            max: sorted[1]
        });
    };

    let newFlow;

    //gather all random makes sure we use all the random events at least once
    if (gatherAllRandom) {
        newFlow = chance.shuffle(cohort.randomEvents.events);

    } else {
        let weightedRandomEvents = [];
        for (let randomEvent of cohort.randomEvents.events) {
            let numTimes;
            try {
                numTimes = Math.ceil(randomEvent.meta.frequency / 20);
            } catch (e) {
                numTimes = 500
            }

            //delete randomEvent.meta;
            _.times(numTimes, () => {
                weightedRandomEvents.push(randomEvent)
            })

        }
        newFlow = chance.pickset(chance.shuffle(weightedRandomEvents), chance.getInteger({
            min: 2,
            max: cohort.randomEvents.events.length * 2
        }));
    }


    flowTemplate.events = newFlow;
    flowTemplate.meta.flowName = `random flow #${chance.prime()}`;
    flowTemplate.meta.targetConversion = Math.abs(chance.d100() - cohort.randomEvents.meta.dailyChance);

    return flowTemplate;
}


function makePossibleGroup$Names(group, option, chance) {
    let cardinality = group.groupValues.max;

    let $nameTemplate = {
        "propName": "$name",
        "dataType": "string",
        "values": []
    };

    if (option === "companies") {
        for (let i = 0; i < cardinality; i++) {
            if (companyList.length === 0) {
                $nameTemplate.values.push({
                    value: chance.company(),
                    frequency: 1
                });
            } else {
                $nameTemplate.values.push({
                    value: companyList.pop(),
                    frequency: 1
                });
            }
        }


    }

    if (option === "entity") {
        for (let i = 1; i < cardinality + 1; i++) {
            $nameTemplate.values.push({
                value: `${group.groupEntityName} #${i}`,
                frequency: 1
            });
        }
    }


    if (option === "other") {
        try {
            //make sure the user supplied a $name prop
            let suppliedNames = group.groupProfileProps.find(prop => prop.propName === "$name").values;

            //make sure there are values
            if (suppliedNames.length === 0) {
                throw new Error(`$name key for ${group.groupEntityName} is empty :(`);
            }

            // suppliedNames.forEach(function(name) {
            //     $nameTemplate.values.push(name);
            // });

        } catch (e) {
            console.log(`could not find a $name prop on group ${group.groupEntityName}... using default`);
            for (let i = 1; i < cardinality + 1; i++) {
                $nameTemplate.values.push({
                    value: `${group.groupEntityName} #${i}`,
                    frequency: 1
                });
            }
        }
    }

    if ($nameTemplate.values.length > 0) {
        group.groupProfileProps.push($nameTemplate);
    }


}



function make$CreatedAnd$LastSeenProp(peopleOrGroupProps, startDate) {
    const dateFormat = `YYYY-MM-DD`;
    const start = days(startDate);
    const end = days();
    const middle = start.add(start.diff(end, "day"), "day");

    let created = {
        "propName": "$created",
        "dataType": "date",
        "values": {
            "first": start.format(dateFormat),
            "last": end.format(dateFormat),
            "middle": middle.format(dateFormat)
        }
    };

    let lastSeen = {
        "propName": "$last_seen",
        "dataType": "date",
        "values": {
            "first": start.format(dateFormat),
            "last": end.format(dateFormat),
            "middle": middle.format(dateFormat)
        }
    };

    peopleOrGroupProps.push(lastSeen);
    peopleOrGroupProps.push(created);
}



function superPropSpecificConversion(cohort, chance) {
    cohort.eventFlows.forEach((flow) => {
        //get conversion + chaos from flow
        let flowConversion = flow.meta.targetConversion;
        let flowChaos = flow.meta.chaosRate;

        flow.superProps.forEach((superProp) => {
            if (superProp.dataType !== "number" && superProp.dataType !== "date") {
                superProp.values.forEach((superPropValue) => {
                    //re-roll chaos
                    let superPropChaos = chance.integer({
                        min: flowChaos * -1,
                        max: flowChaos
                    });

                    //make sure conversion is not > 80 or 0, otherwise do some random stuff with the frequency
                    let sumChaosAndConversion = Math.abs(flowConversion + superPropChaos);
                    let superPropsConversion = sumChaosAndConversion < 80 ? sumChaosAndConversion + 1 : superPropValue.frequency + chance.integer({
                        min: 1,
                        max: 30
                    });

                    //mutuate each value
                    superPropValue.chaosRate = Math.abs(superPropChaos);
                    superPropValue.targetConversion = superPropsConversion;
                });
            }
        });
    });
}

//utility function for visiting every single key on an object
function iterateAllValuesTurnToIntegers(obj) {
    Object.keys(obj).forEach(key => {

        // console.log(`key: ${key}, type: ${typeof obj[key]}`)

        //recursion :(
        if (typeof obj[key] === 'object') {
            iterateAllValuesTurnToIntegers(obj[key]);
        }

        //ewww ... mutating the input
        else if (typeof obj[key] === 'string') {
            //check if it can be parsed
            const parsed = filterInt(obj[key]);
            //if it's NaN, don't changed it
            obj[key] = isNaN(parsed) ? obj[key] : parsed;
        }
    });

    return obj;
}

//the best way to find strings that are integers in disguise
//https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/parseInt#a_stricter_parse_function
function filterInt(value) {
    if (/^[-+]?(\d+|Infinity)$/.test(value)) {
        return Number(value);
    } else {
        return NaN;
    }
}

//avoid doing [...] a bunch of times
function dupeArray(array, times) {
    let dupeArray = [];

    for (let i = 0; i < times; i++) {
        array.forEach(item => dupeArray.push(item));
    }

    return dupeArray;
}

function median(maxNumber) {
    const arrayOfNumbers = Array(maxNumber).fill().map((element, index) => index)
    const mid = Math.floor(arrayOfNumbers.length / 2);
    const nums = [...arrayOfNumbers].sort((a, b) => a - b);
    return arrayOfNumbers.length % 2 !== 0 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

module.exports = transformDungeon;