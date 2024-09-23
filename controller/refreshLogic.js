const Chance = require('chance');
const days = require('dayjs');

function transformDungeonForRefresh(dungeonSpec, lastRun) {
    //seed chance with... something different!
    const chance = new Chance(Math.random() * Math.random());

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
    const completeSpec = Object.assign({}, dungeonSpec);
    //erase service accounts
    completeSpec.config.serviceAcct = ``
    completeSpec.config.pass = ``

    //start date config
    const dateFormat = `YYYY-MM-DD`;
    const globalStartDate = days(completeSpec.config.startDate);

    const shouldCreateNewUsers = Math.random() < 0.5;

    //50% of the time, create new users
    if (shouldCreateNewUsers) {
        completeSpec.config.seed += chance.string()
    }

    //end date is always today
    const now = days();
    let originalEndDate = days(completeSpec.config.endDate)
    completeSpec.config.endDate = now.format(dateFormat);

    //last run is hopefully populated; if not assume 30 days before today
    if (lastRun) {
        completeSpec.config.startDate = days(lastRun).subtract(chance.getInteger({ min: 1, max: 4 }), 'days').format(dateFormat);
    } else {
        completeSpec.config.startDate = now.subtract(30, 'days').format(dateFormat);
    }

    //for every cohort
    completeSpec.cohorts.forEach((cohort) => {
        //remove first time flows if we're not making new users
        if (!shouldCreateNewUsers) {
            cohort.eventFlows = cohort.eventFlows?.filter(flow => !flow.meta.isFirstTime)
        }

		//remove the first user start date
		if (cohort.meta.firstUserDate !== "") {
			cohort.meta.firstUserDate === ""
		}

    });

    return completeSpec;
}



module.exports = transformDungeonForRefresh;