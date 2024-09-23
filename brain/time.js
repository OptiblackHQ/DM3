const moment = require('dayjs');
const Chance = require('chance');
let now = moment().format('YYYY-MM-DD');

let roll = new Chance();

function getDeltaDays(cohortBorn) {
    let startDate = moment(cohortBorn).format('YYYY-MM-DD');
    days = [];
    while (moment(startDate).format('YYYY-MM-DD') !== moment(now).format('YYYY-MM-DD')) {
        days.push(moment(startDate).format('YYYY-MM-DD'));
        startDate = moment(startDate).add(1, 'day');
    }

    return days;
}

const secondsInADay = 86400;
const secondsInHour = 3600;
const secondsInMinute = 60;
const currentTime = moment.unix();


//EVENT BUNCHINESS
function getNextTimeStamp(date, priorTime, userBornTime, flowAddTime) {
    if (flowAddTime) {
        let oneTwentyith = Math.round(flowAddTime / 20);
        let oneFiftyith = Math.round(flowAddTime / 50);
        let randomBetween = roll.integer({ min: oneFiftyith, max: oneTwentyith })
        let addOrSubtract = roll.bool() ? 1 : -1;
        let nextTime = priorTime + flowAddTime + randomInt(1, 59) + (addOrSubtract * randomBetween);
        return nextTime;
    }
    if (priorTime) {
        //always add a little bit of time
        let nextTime = priorTime + (secondsInMinute * randomInt(0, 27)) + randomInt(1, 59);

        // let chanceToAdvance = roll.d100();

        // //10% of the time, we're going to add a bunch more time
        // if (chanceToAdvance <= 10) {
        //     nextTime = nextTime + (secondsInADay*randomInt(0,7)) + (secondsInHour*randomInt(0,21) + secondsInMinute*randomInt(0,59) + randomInt(1,300));
        // }

        return nextTime;

    }
    //this means we got a date in YYYY-MM-DD format, so cluster around that
    else {
        let nextTime = moment(date).unix() + (secondsInHour * randomInt(0, 23)) + (secondsInMinute * randomInt(0, 59)) + randomInt(3, 300);
        while (nextTime > currentTime) {
            //keep rolling back so we don't get a time greater than the present
            nextTime = nextTime + (secondsInHour * randomInt(-24, -1)) + (secondsInMinute * randomInt(-59, -1)) + randomInt(-300, -1);
        }
        if (userBornTime) {
            while (nextTime < userBornTime) {
                //roll forward so we don't get a time before born time
                nextTime = nextTime + (secondsInHour * randomInt(1, 24)) + (secondsInMinute * randomInt(1, 59)) + randomInt(1, 300);
            }
        }
        return nextTime;
    }

}

function getDaysInBetween(start, end) {
    let startDate = moment(start).unix();
    let endDate = moment(end).unix();

    let daysInBetween = [];
    let numDays = chance.getInteger({
        min: 2,
        max: 10
    });

    for (let i = 0; i < numDays; i++) {
        let randomDateTime = chance.getInteger({
            min: startDate,
            max: endDate
        });

        //https://help.mixpanel.com/hc/en-us/articles/115004547063-Properties-Supported-Data-Types#date
        let dateTimeISO = moment.unix(randomDateTime).format('YYYY-MM-DDTHH:MM:ss');
        daysInBetween.push(dateTimeISO);
    }

    return daysInBetween;
}

function getRandomTimeInThePast() {
    return moment()
        .subtract(randomInt(0, 100), 'day')
        .subtract(randomInt(0, 100), 'hour')
        .subtract(randomInt(0, 100), 'minute')
        .subtract(randomInt(0, 100), 'second')
        .unix();
}


function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min) + min);
}


module.exports = {
    getDeltaDays: getDeltaDays,
    getNextTimeStamp: getNextTimeStamp,
    getDaysInBetween: getDaysInBetween,
    getRandomTimeInThePast: getRandomTimeInThePast
};