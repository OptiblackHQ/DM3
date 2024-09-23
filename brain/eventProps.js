const _ = require('underscore');
const devices = require('./defaults/devices');
const browsers = require('./defaults/browsers');
const attributon = require('./defaults/attributon');
const companies = require('./defaults/companies');
const misc = require('./defaults/misc');
const locations = require('./defaults/locations');


function makeDefaultProps(isWeb, isiOS, isAndroid, caller) {


    let props = {};
    let possibleDevices;

    //OY... there's got to be a better way
    if (isWeb && isiOS && isAndroid) {
        possibleDevices = [...devices.desktopDevices, ...devices.iosDevices, ...devices.androidDevices]
    } else if (isWeb && isiOS) {
        possibleDevices = [...devices.desktopDevices, ...devices.iosDevices];
    } else if (isWeb && isAndroid) {
        possibleDevices = [...devices.desktopDevices, ...devices.androidDevices];
    } else if (isiOS && isAndroid) {
        possibleDevices = [...devices.iosDevices, ...devices.androidDevices];
    } else if (isWeb) {
        possibleDevices = [...devices.desktopDevices];
    } else if (isiOS) {
        possibleDevices = [...devices.iosDevices];
    } else if (isAndroid) {
        possibleDevices = [...devices.androidDevices];
    } else {
        possibleDevices = [...devices.desktopDevices];
    }


    let chosenDevice = chance.pickone(possibleDevices);
    let chosenBrowser = chance.pickone(browsers.listOfBrowsers);
    let chosenBrowserVersion = chance.pickone(browsers.possibleVersions);
    let chosenAttribution = chance.pickone(attributon);
    let appVersion = chance.pickone(misc.appVersionString);
    let domain = chance.domain();
    let url = chance.url({
        domain: domain
    });
    let loc = chance.pickone(locations);

    let defaults = {
        $city: loc.city,
        $region: loc.region,
        $browser: chosenBrowser,
        $browser_version: chosenBrowserVersion,
        $device: chosenDevice.name,
        $os: chosenDevice.os,
        $source: 'dungeon master 3 (by AK)',
        $mp_lib: 'DM3',
        $referrer: url,
        $referring_domain: domain,
        $screen_height: chosenDevice.height,
        $screen_width: chosenDevice.width,
        $search_engine: chance.pickone(misc.searchEngines),
        mp_keyword: chance.string({
            pool: 'foo bar baz',
            length: 6
        }),
        utm_campaign: chance.pickone(chosenAttribution.utm_campaign),
        utm_medium: chance.pickone(chosenAttribution.utm_medium),
        utm_source: chosenAttribution.utm_source.toString(),
        utm_content: chance.pickone(chosenAttribution.utm_content),
        utm_term: chance.pickone(chosenAttribution.utm_term)
            // $app_version_string: appVersion

    };

    if (caller === "user") {
        defaults.$country_code = loc.code;
    }

    if (caller === "event") {
        defaults.mp_country_code = loc.country;
    }




    return defaults;

}








exports.makeDefaultProps = makeDefaultProps;