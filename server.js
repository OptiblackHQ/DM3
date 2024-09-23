//dependencies
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const serveIndex = require('serve-index');
const app = express();

//logging for dev mode
if (process.env.NODE_ENV === 'dev') {
    app.use(logger('dev'));
}

//boilerplate stuff
const bytesInMegaBytes = 1000000
app.use(express.json({
    limit: 5 * bytesInMegaBytes
}));
app.use(express.urlencoded({
    extended: false
}));
app.use(cookieParser());

//adding dev cookies as middleware
app.use(function (req, res, next) {
    if (process.env.NODE_ENV.includes('dev')) {
        //set a new cookie           
        res.cookie('mode', "dev", {
            maxAge: 900000,
            httpOnly: false,
            sameSite: 'strict'
        });
    }
    if (process.env.NODE_ENV.includes('local')) {
        //set a new cookie           
        res.cookie('mode', "local", {
            maxAge: 900000,
            httpOnly: false,
            sameSite: 'strict'
        });
    }

    if (process.env.NODE_ENV.includes('production')) {
        //set a new cookie           
        res.cookie('mode', 'prod', {
            maxAge: 900000,
            httpOnly: false
            //sameSite: 'strict'
        });

        //for idmgmt: https://cloud.google.com/iap/docs/identity-howto
        const user = req.headers['x-goog-authenticated-user-email']
        if (user) {
            res.cookie('user', user, {
                maxAge: 900000,
                httpOnly: false
                //sameSite: 'none'
            })
        }

    }
    next();
});

//establish path for static assets
app.use(express.static(path.join(__dirname, 'ui')));


//routers
const indexRouter = require('./routes/index');
const dungeonRouter = require('./routes/createDungeon');
const dungeonRefresh = require('./routes/refreshDungeon');
const simpleDungeon = require('./routes/simpleDungeon');
const simpleUI = require('./routes/simple');
const sfdcValidate = require('./routes/sfdc');
const fileListOptions = {
    'icons': false,
    'template': (locals, cb) => {
        cb(null, JSON.stringify(locals.fileList))
    },
    'filter': (fileName) => {
        return fileName.includes('json');
    }
}

//endpoints
app.use('/', indexRouter);
app.use('/simple', simpleUI);
app.use('/lite', simpleUI);
app.use('/createDungeon', dungeonRouter);
app.use('/refreshDungeon', dungeonRefresh);
app.use('/simpleDungeon', simpleDungeon);
app.use('/sfdcValidate', sfdcValidate);
//app.use('/dungeonTemplates', express.static(path.join(__dirname, 'ui/dungeonTemplates')), serveIndex(path.join(__dirname, 'ui/dungeonTemplates'), fileListOptions));
app.use('/dungeonTemplates', serveIndex(path.join(__dirname, 'ui/dungeonTemplates'), fileListOptions));
module.exports = app;



//fun stuff
const titleMsg =
    `                                                                 
   _                                            _              ___ 
 _| |_ _ ___ ___ ___ ___ ___      _____ ___ ___| |_ ___ ___   |_  |
| . | | |   | . | -_| . |   |    |     | .'|_ -|  _| -_|  _|  |_  |
|___|___|_|_|_  |___|___|_|_|    |_|_|_|__,|___|_| |___|_|    |___|
            |___|                                                  

`;

const tagline = `        ... of that which we cannot speak, we must pass over in silence ...\nv1.1`;

//only show fancy banner when running locally
if (!process.env.NODE_ENV.includes('prod')) {
    console.log('\n\n\n');
    console.log(titleMsg);
    console.log(tagline);
    console.log('by AK\nak@mixpanel.com');
    console.log('\n');


    console.log(`running in ${process.env.NODE_ENV} mode`);
    console.log('visit http://localhost:3000 in your browser!');
    console.log('(ctrl+c to kill the server)');
} else {
    console.log('starting dm3');
    console.log('app alive on 8080');
}
console.log('\n\n\n');





//the best logging function ever
//https://stackoverflow.com/a/27610197/4808195
global.log = function (item, maxDepth = 100, depth = 0) {
    if (depth > maxDepth) {
        console.log(item);
        return;
    }
    if (typeof item === 'object' && item !== null) {
        Object.entries(item).forEach(([key, value]) => {
            console.group(key + ' : ' + (typeof value));
            log(value, maxDepth, depth + 1);
            console.groupEnd();
        });
    } else {
        console.log(item);
    }
};