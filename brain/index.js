// LIBS
const getDeltaDays = require('./time').getDeltaDays;
const handleCohorts = require('./cohort').main;
const buildGroupProfiles = require('./groupProfile').buildGroupProfile;
const Chance = require('chance');
const writeToFile = require('./writeToFile').writeToFileSync;

//this is invoked by ./routes/createDungeon.js as a forked process
process.on('message', (msg) => {
    const {
        command,
        folder,
        spec
    } = msg;

    if (command === "makeData") {
        main(spec, folder);
    }
});

function main(dungeonSpec, dataFolderPath) {

    let spec = dungeonSpec;
    let folders = dataFolderPath;
    const chance = new Chance(spec.config.seed);
    const userChance = new Chance(spec.config.seed);

    //make sure chance never pulls a min greater than a max
    chance.getInteger = function(obj) {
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

        return chance.integer({
            min: sorted[0],
            max: sorted[1]
        });
    };

    //a couple of globals!
    global.spec = spec;
    global.folders = folders;
    global.chance = chance;
    global.userChance = userChance;
    global.usersCreated = 0;
    global.algo = spec.config.algo;

    console.log(`building data for "${spec.config.name}"`);

    //these dates represent the possible dates a user can be 'born'
    const cohortsWithDates = spec.cohorts.map(function(cohort) {
        let fullListOfDays = getDeltaDays(cohort.meta.firstUserDate);

        //dont let any users be born today
        let today = fullListOfDays.pop();

        let algo = spec.config.algo;
        let ch = new Chance();

        //weigh all dates for a pseudo-normal distribution
        let weightedDates = getWeightedDates(fullListOfDays, algo, ch);

        //set emphasis days for each algo
        if (algo === "steadyGrowth") {
            //more users 'start' at the 'end' of the time series
            let reversedDays = fullListOfDays.slice().reverse();
            let emphasizeDays = reversedDays.slice(reversedDays.length > 9 ? 10 : 1, Math.round(fullListOfDays.length / chance.integer({ min: 4, max: 6 })) + 1);
            emphasizeDays = dupeArray(emphasizeDays, chance.getInteger({
                min: 10,
                max: 20
            }));
            fullListOfDays = [...reversedDays, ...emphasizeDays, ...weightedDates, ...fullListOfDays];
        }

        if (algo === "churnAndBurn") {
            //more users 'start' at the 'beginning' of the time series
            let emphasizeDays = fullListOfDays.slice(fullListOfDays.length > 30 ? 20 : 1, Math.round(fullListOfDays.length / chance.integer({ min: 4, max: 6 })) + 1);
            emphasizeDays = dupeArray(emphasizeDays, chance.getInteger({
                min: 10,
                max: 20
            }));
            fullListOfDays = [...fullListOfDays, ...emphasizeDays, ...weightedDates];
        }

        if (algo === "predictablePolly") {
            //3 peaks
            let peakOne = fullListOfDays[Math.round(fullListOfDays.length * 0.25) + chance.getInteger({ min: -3, max: 3 })];
            let peakTwo = fullListOfDays[Math.round(fullListOfDays.length * 0.50) + chance.getInteger({ min: -3, max: 3 })];
            let peakThree = fullListOfDays[Math.round(fullListOfDays.length * 0.75) + chance.getInteger({ min: -3, max: 3 })];
            let emphasizeDays = [peakOne, peakTwo, peakThree];

            emphasizeDays = dupeArray(emphasizeDays, chance.getInteger({
                min: 30,
                max: 66
            }));

            fullListOfDays = [...fullListOfDays, ...emphasizeDays, ...weightedDates];
        }

        if (algo === "utterChaos") {
            //fucked up random shit
            fullListOfDays = ch.shuffle(fullListOfDays);
            let emphasizeDays = fullListOfDays.slice(0, 20);
            emphasizeDays = dupeArray(emphasizeDays, chance.getInteger({
                min: 30,
                max: 66
            }));
            fullListOfDays = [...fullListOfDays, ...emphasizeDays, ...weightedDates];
        }

        //shuffle days once they are weighted
        cohort.meta.datesBeginToEnd = ch.shuffle(fullListOfDays);

        return cohort;
    });



    //delegate each cohort to cohorts.js ... they will take care 
    cohortsWithDates.forEach(function(cohort) {
        if (!process.env.NODE_ENV.includes('prod')) {
            console.log(`creating cohort: "${cohort.meta.cohortName}"  (${cohort.meta.numberOfUsers} users)`);
        }
        handleCohorts(cohort, spec.config);
    });


    //handle any leftover datapoints to write
    writeToFile(null);

    //make group profiles    
    const justGroupData = spec.cohorts.map(function(cohort) {
        return cohort.groups;
    });

    //get rid of undefined groups
    const allGroups = justGroupData.filter((foo) => {
        return foo;
    });

    //only do groups if there's groups
    if (allGroups.length > 0) {

        let mergedGroupsData;


        allGroups.forEach(function(group) {
            mergedGroupsData = [
                ...group
            ];
        });

        if (!process.env.NODE_ENV.includes('prod')) {
            console.log(`modeling ${mergedGroupsData.length} group entities for "${spec.config.name}"`);
        }

        mergedGroupsData.forEach(function(group) {
            buildGroupProfiles(group, spec.config);
        });
    }

    //handle any leftover datapoints to write
    writeToFile(null);

    console.log(`data for "${spec.config.name}" finished!`);

    process.send({
        command: "complete",
        path: dataFolderPath,
        spec: spec
    });

}

module.exports = main;

///helpers
function dupeArray(array, times) {
    let dupeArray = [];

    for (let i = 0; i < times; i++) {
        array.forEach(item => dupeArray.push(item));
    }

    return dupeArray;
}


function getWeightedDates(listOfDays, algo, ch) {
    let lengthOfDates = listOfDays.length;
    let middleDate = listOfDays[Math.floor(listOfDays.length / 2)];
    let middleIndex = listOfDays.indexOf(middleDate) + Math.round(lengthOfDates / 10);


    let weightedDates = [];

    for (let x = 0; x < 1500; x++) {

        switch (algo) {
            case "steadyGrowth":
                //peak @ end
                middleIndex = Math.round((lengthOfDates + middleIndex) / 2);
                if (chance.d4() > 2) middleIndex += ch.d20();
                if (middleIndex > lengthOfDates) middleIndex = lengthOfDates - ch.d4();
                break;

            case "churnAndBurn":
                //peak @ middle
                middleIndex = Math.round((lengthOfDates - middleIndex) / 2);
                break;

            case "utterChaos":
                //different peak every cycle
                middleIndex = ch.integer({
                    min: 0,
                    max: lengthOfDates
                });
                break;

            case "predictablePolly":
                //three middle peaks
                let firstPeak = Math.round(lengthOfDates * 0.333333);
                let secondPeak = middleIndex;
                let thirdPeak = Math.round(lengthOfDates * 0.666666);
                let choosePeak = ch.integer({
                    min: 1,
                    max: 3
                });

                if (choosePeak === 1) middleIndex = firstPeak;
                if (choosePeak === 2) middleIndex = secondPeak;
                if (choosePeak === 3) middleIndex = thirdPeak;
                break;
        }
        let arrIndex = Math.abs(Math.round(ch.normal({
            mean: middleIndex,
            dev: Math.floor(lengthOfDates / 4)
        })));

        if (arrIndex > lengthOfDates) {
            arrIndex = lengthOfDates;
        }
        weightedDates.push(listOfDays[arrIndex]);
    }

    return weightedDates.filter(x => x);

}