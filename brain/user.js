const eventFlows = require('./eventFlows').main;
const getDefaults = require('./eventProps').makeDefaultProps;
const getProp = require('./propertyTypes').returnChosenPropValues;
const writePeopleProps = require('./writeToFile').writeToFileSync;
const getRandomTime = require('./time.js').getRandomTimeInThePast;
const Chance = require('chance');
const dayjs = require('dayjs');



//this instance of chance is deliberately unseeded
const randomChance = new Chance();
randomChance.getInteger = function(obj) {
    //if a "median" is sent, make it the 'mode'
    if (obj.median) {
        if (chance.d100() <= 10) {
            return obj.median;
        }
    }

    let nums = [obj.min, obj.max];
    let sorted = nums.sort(function(a, b) {
        return a - b;
    });

    return this.integer({
        min: sorted[0],
        max: sorted[1]
    });
};
const secondsInDay = 86400;
const secondsInHour = 3600;

function makeAUser(cohortConfig, spec) {
    //model user
    chance.mixin({
        'user': function(anon) {
            const uuid = userChance.guid();

            //every user gets these props
            const baseProfile = {
                distinct_id: uuid,
                // $name: anon ? uuid : name,
                $email: anon ? "anonymous" : userChance.email(),
                dmCohort: cohortConfig.meta.cohortName
            };

            return baseProfile;
        }
    });

    let isUserAnonymous = cohortConfig.meta.switches.isAnon;
    let aglgo = spec.algo;


    //create a user; make anon if they are anon
    let user = chance.user(isUserAnonymous);

    let firstFlow = cohortConfig.eventFlows.filter(function(flows) {
        return flows.meta.isFirstTime;
    });


    //if they do not include an onboarding flow, just pick a random one first
    if (firstFlow.length === 0) {
        try {
            firstFlow = [randomChance.pickone(cohortConfig.eventFlows)];
        } catch (e) {
            console.error(`failed to find flows for ${cohortConfig.meta.name} in ${spec.config.name}`)
            return false;
        }
    }

    let randomStartDate;
	try {
		randomStartDate = randomChance.pickone(cohortConfig.meta.datesBeginToEnd);
	}
	catch (e) {
		randomStartDate = spec.config.startDate
	}
    let hasDefaultProps = cohortConfig.meta.switches.hasDefaultEventProps;
    let isWeb = cohortConfig.meta.switches.isWeb;
    let isiOS = cohortConfig.meta.switches.isiOS;
    let isAndroid = cohortConfig.meta.switches.isAndroid;


    //delegate first flow to event flows
    let isRetained = eventFlows(firstFlow, user, randomStartDate, hasDefaultProps, isWeb, isiOS, isAndroid, cohortConfig.groups, null, cohortConfig.globalProps);
    let lastSeen;

    //if they are retained, do more flows
    if (isRetained.retained) {

        let churned = false;
        let d = new Date();
        let currentTime = Math.round(d.getTime() / 1000) + Math.round(secondsInDay / 4);

        //max number of flows a user can do
        let flowsCap = randomChance.integer({
            min: 1000,
            max: 2000
        });

        //always add time to whne they were born
        let lastTimeFromData = isRetained.lastTime + randomChance.integer({
            min: 1,
            max: secondsInHour
        });
        let userBornTime = isRetained.lastTime;

        //for steady growth, up the flows cap
        if (algo === "steadyGrowth") {
            flowsCap += randomChance.integer({
                min: 1,
                max: 3000
            });

            //add a bit of time to the current time to get the lift effect
            currentTime = currentTime + randomChance.integer({
                min: secondsInHour,
                max: secondsInHour * 11
            });
        }

        //for churn n burn, decrement the flows cap
        if (algo === "churnAndBurn") {
            flowsCap += randomChance.integer({
                min: -1000,
                max: 100
            });
        }

        //for predictable polly, mess with the flows cap
        if (algo === "predictablePolly") {
            flowsCap += 500;
            flowsCap += randomChance.integer({
                min: -1500,
                max: 1000
            });
        }

        //for utter chaos a do crazy random shit
        if (algo === "utterChaos") {
            flowsCap -= 100;
            flowsCap -= randomChance.getInteger({
                min: 1000,
                max: 2000
            });
            flowsCap += randomChance.getInteger({
                min: randomChance.integer({
                    min: -3000,
                    max: -1000
                }),
                max: randomChance.integer({
                    min: -1000,
                    max: 3000
                })
            });

            //but don't let the flows cap get out of control
            if (Math.abs(flowsCap) > 4000) {
                flowsCap = 2103;
            }
        }


        //power cohorts have a longer timeline + higher flows cap
        const isPowerCohort = cohortConfig.meta.switches.isPowerCohort;
        if (isPowerCohort) {
            currentTime = currentTime + randomChance.integer({
                min: secondsInHour,
                max: secondsInHour * 6
            });

            flowsCap += randomChance.integer({
                min: 1,
                max: 3000
            });
        }

        //make sure flows cap is positive
        let numOfFlowsDone = 1;
        flowsCap = Math.abs(flowsCap);
        let didCompleteFlow = true;


        //continue to run flows until they have churned or they hit the flows cap  
        while (!churned && (numOfFlowsDone < flowsCap)) {
            let chanceToChurn;

            //roll to see if we use churn number or retain number
            const useChurnOrRetain = randomChance.d100();

            //USE CHURN CHANCE
            if (useChurnOrRetain <= 50) {
                chanceToChurn = cohortConfig.meta.chanceToChurnEveryDay;
            }

            //USE RETAIN CHANCE
            else {
                chanceToChurn = 100 - cohortConfig.meta.chanceToBeSeenEveryDay;
            }

            //on odd rolls, use chaos!
            if (useChurnOrRetain % 2 === 1) {
                chanceToChurn += randomChance.integer({
                    min: (-1 * cohortConfig.meta.chaosRate),
                    max: cohortConfig.meta.chaosRate
                });
            }

            //actual churn calculation
            churned = randomChance.bool({
                likelihood: Math.abs(chanceToChurn / randomChance.integer({
                    min: 5,
                    max: 20
                }))
            });

            //power cohorts rarely churn
            if (isPowerCohort && (useChurnOrRetain < 85)) {
                churned = false;
            }

            //critical success!
            if (useChurnOrRetain === 100 || useChurnOrRetain === 42) {
                churned = false;
            }

            //critical fail!
            if (useChurnOrRetain === 1 || useChurnOrRetain === 50) {
                churned = true;
            }

            //don't churn on first flow
            if (numOfFlowsDone <= 1 && churned) {
                churned = false;
            }

            //if they have churned, unchurn them 10% of the time
            if (churned) {
                churned = randomChance.bool({
                    likelihood: 90
                });
            }

            //unchurn users 50% of the time
            if (algo === "steadyGrowth" && churned) {
                churned = randomChance.bool({
                    likelihood: 50
                });
            }

            //unchurn users 20% of the time
            if (algo === "predictablePolly" && churned) {
                churned = randomChance.bool({
                    likelihood: 80
                });
            }

            //unchurn users 10% of the time
            if (algo === "churnAndBurn" && churned) {
                churned = randomChance.bool({
                    likelihood: 90
                });
            }

            //unchurn users between 30% and 90% of the time
            if (algo === "utterChaos" && churned) {
                churned = randomChance.bool({
                    likelihood: randomChance.integer({
                        min: 30,
                        max: 90
                    })
                });
            }

            let iterations = 0;
            //make sure they don't do events in the future OR before they were born
            while (lastTimeFromData >= currentTime || lastTimeFromData <= userBornTime) {
                lastTimeFromData = randomChance.getInteger({
                    min: userBornTime + secondsInHour,
                    max: currentTime
                });
                iterations++;
                //if we can't find a time after 50k guesses, just break
                if (iterations > 50000) {
                    churned = true;
                    break;
                }
            }


            //do another flow
            let nextFlow = retainedFlows(cohortConfig, user, lastTimeFromData, userBornTime);
            numOfFlowsDone++;
            lastTimeFromData = nextFlow.lastTime;
            didCompleteFlow = nextFlow.didCompleteFlow;

            let likelihood = {
                steadyGrowth: randomChance.integer({
                    min: 70,
                    max: 80
                }),
                predictablePolly: randomChance.integer({
                    min: 40,
                    max: 60
                }),
                churnAndBurn: randomChance.integer({
                    min: 10,
                    max: 20
                }),
                utterChaos: randomChance.integer({
                    min: 10,
                    max: 90
                })
            };


            let rollbackOrFoward = randomChance.bool({
                likelihood: likelihood[algo]
            });

            //let allPossibleDays = randomChance.shuffle(cohortConfig.meta.datesBeginToEnd.slice());
            let allPossibleDays = cohortConfig.meta.datesBeginToEnd.slice();

            //make it possible for events to occur today, but in an unpredictable way
            if (randomChance.bool({
                    likelihood: likelihood[algo]
                })) {

                allPossibleDays.push(dayjs().format('YYYY-MM-DD'));

                if (!randomChance.bool({
                        likelihood: likelihood[algo]
                    })) {
                    allPossibleDays = randomChance.shuffle(allPossibleDays);
                }
            }

            let potentialNextTime = dayjs(randomChance.pickone(allPossibleDays)).unix();

            if (rollbackOrFoward) {
                //roll foward
                while (potentialNextTime < lastTimeFromData && potentialNextTime < userBornTime) {
                    potentialNextTime = dayjs(allPossibleDays.pop()).unix();
                    //if we exhaused the list just pick something!
                    if (allPossibleDays.length <= 0) {
                        potentialNextTime = randomChance.getInteger({
                            min: lastTimeFromData,
                            max: currentTime
                        });
                        break;
                    }
                }

                //sometimes use the weighted date
                if (randomChance.bool()) {
                    lastTimeFromData = dayjs.unix(potentialNextTime).format('YYYY-MM-DD');
                } else {
                    lastTimeFromData = potentialNextTime;
                }


            } else {
                //roll back
                while (potentialNextTime > lastTimeFromData && potentialNextTime < userBornTime) {
                    potentialNextTime = dayjs(allPossibleDays.pop()).unix();
                    //if we exhaused the list just pick something!
                    if (allPossibleDays.length <= 0) {
                        potentialNextTime = randomChance.getInteger({
                            min: userBornTime + randomChance.getInteger({
                                min: secondsInHour,
                                max: secondsInHour * 2
                            }),
                            max: lastTimeFromData
                        });
                        break;
                    }
                }

                //sometimes use the weighted date
                if (randomChance.bool()) {
                    lastTimeFromData = dayjs.unix(potentialNextTime).format('YYYY-MM-DD');
                } else {
                    lastTimeFromData = potentialNextTime;
                }
            }





            lastSeen = nextFlow.lastTime;


        }

    } else {
        //user churned before onboarding; do nothing
        //console.log(`${user.$name} churned BEFORE required flow!`)
    }

    //at this point, all the user's events are finished
    buildUserProfile(user, cohortConfig.peopleProps, cohortConfig.meta.switches.hasDefaultPeopleProps, isWeb, isiOS, isAndroid, isUserAnonymous, spec, lastSeen);


}

function retainedFlows(cohortConfig, user, lastTime, userBornTime) {

    let useageFlows = cohortConfig.eventFlows.filter(function(flows) {
        return !flows.meta.isFirstTime;
    });

    //if there are no usage flows, just use all flows
    if (useageFlows.length === 0) {
        useageFlows = cohortConfig.eventFlows;
    }

    let hasDefaultProps = cohortConfig.meta.switches.hasDefaultEventProps;
    let isWeb = cohortConfig.meta.switches.isWeb;
    let isiOS = cohortConfig.meta.switches.isiOS;
    let isAndroid = cohortConfig.meta.switches.isAndroid;



    //delegate flow to event flows
    let isRetained = eventFlows(useageFlows, user, lastTime, hasDefaultProps, isWeb, isiOS, isAndroid, cohortConfig.groups, userBornTime, cohortConfig.globalProps);

    return {
        lastTime: isRetained.lastTime,
        didCompleteFlow: isRetained.retained
    };
}

//todo: put this in it's own file
function buildUserProfile(user, peopleProps, useDefaults, isWeb, isiOS, isAndroid, isAnon, spec, lastTimeFromData = getRandomTime()) {

    //default people props
    let defaultPeopleProps;
    if (useDefaults) {
        let grabDefaults = getDefaults(isWeb, isiOS, isAndroid, "user");
        defaultPeopleProps = grabDefaults;
    } else {
        defaultPeopleProps = {};
    }

    //explicit people props
    let addedPeopleProps = {};
    if (peopleProps) {
        peopleProps.forEach(function(peopleProp) {
            let chosenValue = getProp(peopleProp.dataType, peopleProp.values);
            addedPeopleProps[peopleProp.propName] = chosenValue;
        });
    }

    //names and photos
    const gender = chance.pickone(['male', 'female']);
    const name = `${chance.first({gender: gender})} ${chance.last()}`;
    const avatarPrefix = `https://randomuser.me/api/portraits`;
    const randomAvatarNumber = chance.integer({
        min: 1,
        max: 99
    });
    const avatar = gender === 'male' ? `/men/${randomAvatarNumber}.jpg` : `/women/${randomAvatarNumber}.jpg`;
    const avatarURL = avatarPrefix + avatar;

    //collect all attributes    
    let profile = {
        token: spec.token,
        $distinct_id: user.distinct_id,
        $time: lastTimeFromData,
        $ip: "0",
        "$set": {
            ...user,
            ...defaultPeopleProps,
            ...addedPeopleProps
        }
    };

    //anon stuff
    if (isAnon) {
        profile.$set.$name = user.distinct_id;
    } else {
        profile.$set.$name = name;
        profile.$set.$avatar = avatarURL;
        profile.$set.gender = gender;
    }


    writePeopleProps(profile, 'people');

    return true;


}

exports.main = makeAUser;