const userModel = require('./user').main;
const readline = require('readline');

function showProgress(p) {
    //readline.clearLine(process.stdout);
    readline.cursorTo(process.stdout, 0);
    process.stdout.write(`simulating user #${p}`);
}

//keep a 'count' of all users we've created
let usersProcessed = 0;

function main(cohort, spec) {
    while (usersProcessed < cohort.meta.numberOfUsers) {
        userModel(cohort, spec);
        usersProcessed += 1;
        usersCreated += 1;
        //show progress bar in non-production mode
        if (!process.env.NODE_ENV.includes('prod')) {
            showProgress(usersProcessed);
        }
    }

    usersProcessed = 0;
    if (!process.env.NODE_ENV.includes('prod')) {
        console.log(`\ncohort "${cohort.meta.cohortName}" simulation complete!`);
    }


}




exports.main = main;