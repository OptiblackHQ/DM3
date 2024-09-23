//because i like trees
const root = document;

//gobal store
const dm = {
    methods: {},
    mode: "unknown"
};

//global listeners
root.addEventListener('save', function() {
    //check for valid inputs    
    // let isValid = dm.methods.validateDungeonSpec();

    // if (!isValid) {
    //     return false;
    // }
    // //AT THIS POINT ALL THE DATA IS VALID
    // console.log('dungeon is valid!');

    let dungeonData = dm.methods.getDungeonSpec();
    dm.methods.saveFile(dungeonData);
    mixpanel.track('save', dungeonData);

});

root.addEventListener('saveAndRun', function() {
    //check for valid inputs    
    let isValid = dm.methods.validateDungeonSpec();

    if (!isValid) {
        return false;
    }

    //AT THIS POINT ALL THE DATA IS VALID
    console.log('dungeon is valid!');

    let dungeonData = dm.methods.getDungeonSpec();
    mixpanel.track('run', dungeonData);


    //hide everything
    Array.from(document.body.querySelectorAll('*')).forEach((node) => {
        node.setAttribute('hidden', true)
    });

    //show loader
    const loader = document.createElement('dm-loader');
    loader.appendAfter(document.querySelector('dm-nav'));


    //send to server
    dm.methods.createDungeon(dungeonData).then(message => {
        if (message === "gotcha!" || message.includes(`https://mixpanel.com/project/`)) {
            //show everything
            Array.from(document.body.querySelectorAll('*')).forEach((node) => {
                node.removeAttribute('hidden', false)
            });

            //remove loader
            document.querySelector('dm-loader').remove();
            mixpanel.track('complete', dm.methods.getDungeonSpec());

            //put messages on top
            let dmMessages = root.querySelector("dm-messages").shadowRoot.querySelector("#container");
            dmMessages.classList.add('visible');
            dmMessages.querySelector('#dungeonComplete').classList.add('visible');

            //popup window
            if (message.includes(`https://mixpanel.com/project/`)) {
                let projUrl = new URL(message);
                window.open(projUrl, "_blank");
                const a = document.createElement('span');
                a.innerHTML = `<a href="${message}" target="_blank">OPEN PROJECT</a>`                
                dmMessages.insertBefore(a, dmMessages.querySelector("#missingData"));
            }

        }

    }).catch((e) => {
        alert('uh oh! DM server is not responding... please let AK know immediately...');
        console.log(e)
    });
});

//recieve load event from <dm-nav>
root.addEventListener('load', function(loadEvent) {
    let dungeonConfig = loadEvent.detail.config;
    let dungeonCohorts = loadEvent.detail.cohorts;
    let eventPool = loadEvent.detail.eventPool;
    dm.methods.setDungeonSpec(dungeonConfig, dungeonCohorts, eventPool);
    mixpanel.track('load', { ...dungeonConfig, ...dungeonCohorts, ...eventPool });

});



//shared methods
dm.methods.makeID = function create_UUID() {
    var dt = new Date().getTime();
    var uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = (dt + Math.random() * 16) % 16 | 0;
        dt = Math.floor(dt / 16);
        return (c == 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
    return uuid;
};

dm.methods.getRandomInt = function getRandomInt(min, max) {
    min = Math.ceil(min);
    max = Math.floor(max);
    return Math.floor(Math.random() * (max - min + 1)) + min;
};

//validation
dm.methods.validateDungeonSpec = function() {
    //dom modules
    let dmMessages = root.querySelector("dm-messages").shadowRoot.querySelector("#container");
    let config = root.querySelector('dm-global-config');
    let cohorts = Array.from(root.querySelector("dm-cohorts").shadowRoot.querySelectorAll("#cohortContainer > single-cohort[data]"));

    //tell <cohort-meta> to validate itself    
    let configValidate = new CustomEvent("validateConfig", {
        bubbles: true,
        composed: true

    });
    config.dispatchEvent(configValidate);

    //tell each <single-cohort> to validate itself    
    let cohortValidate = new CustomEvent("validateCohort", {
        bubbles: true,
        composed: true

    });

    let areCohortsValid = [];
    //check all cohorts
    for (const cohort of cohorts) {
        cohort.dispatchEvent(cohortValidate);
        areCohortsValid.push(cohort.getAttribute('isValid'));
    }

    //if cohorts OR config are invalid, stop
    if (areCohortsValid.includes('fail') || config.getAttribute('isValid').includes('fail')) {
        dmMessages.classList.add('visible');
        dmMessages.querySelector('#missingData').classList.add('visible');
        return false;
    } else {
        dmMessages.querySelector('#missingData').classList.remove('visible');
    }

    //if there's no cohorts, stop
    if (cohorts.length === 0) {
        dmMessages.classList.add('visible');
        dmMessages.querySelector('#noCohorts').classList.add('visible');
        return false;
    } else {
        dmMessages.classList.remove('visible');
    }

    return true;
};


dm.methods.getDungeonSpec = function() {
    let config = root.querySelector('dm-global-config');
    let eventPool = root.querySelector('dm-event-pool');
    let cohorts = Array.from(root.querySelector("dm-cohorts").shadowRoot.querySelectorAll("#cohortContainer > single-cohort[data]"));
    let cohortData = [];

    //get cohort data
    for (const cohort of cohorts) {
        cohortData.push(JSON.parse(cohort.getAttribute('data')));
    }

    try {
        //get config data
        let configData = JSON.parse(config.getAttribute('data'));
        configData.endDate = new Date().toISOString().split('T')[0];

        //get event pool
        let eventPoolData = JSON.parse(eventPool.getAttribute('data'));

        let dungeonData = {
            config: configData,
            cohorts: cohortData,
            eventPool: eventPoolData
        };

        return dungeonData;
    } catch (e) {
        console.log('failed to get dungeon data!');
    }




};

//loading
dm.methods.setDungeonSpec = function(dungeonConfig, dungeonCohorts, eventPool) {
    //tell <dm-global-config> to populate itself
    let configComponent = root.querySelector('dm-global-config');
    let loadConfigData = new CustomEvent("loadConfigData", {
        bubbles: true,
        composed: true,
        detail: dungeonConfig
    });
    configComponent.dispatchEvent(loadConfigData);


    //tell <dm-cohorts> to populate itself
    let cohortComponent = root.querySelector('dm-cohorts');
    let loadCohortData = new CustomEvent("loadCohortData", {
        bubbles: true,
        composed: true,
        detail: dungeonCohorts
    });
    cohortComponent.dispatchEvent(loadCohortData);

    //populate the event pool

    if (eventPool) {
        let eventPoolComponent = root.querySelector('dm-event-pool');
        let loadEventPoolData = new CustomEvent("loadPool", {
            bubbles: true,
            composed: true,
            detail: eventPool
        });
        eventPoolComponent.dispatchEvent(loadEventPoolData);
    }

};

//saving files
dm.methods.saveFile = function(dungeonData) {
    const dungeonBlob = new Blob([JSON.stringify(dungeonData, null, 2)], {
        type: "text/plain;charset=utf-8"
    });

    saveFile(dungeonBlob, `dungeon-${dungeonData.config.name}.json`);
    console.log('saved spec!');
};

//outline
dm.methods.saveOutline = function(text, name) {
    const dungeonOutline = new Blob([text], {
        type: "text/plain;charset=utf-8"
    });

    saveFile(dungeonOutline, `dungeonOutline-${name}.txt`);
    console.log('saved outline!');
    mixpanel.track('save outline');
};

dm.methods.makeOutline = function(dungeonData, save = true) {
    let textOutline = ``;

    try {
        /* beautify ignore:start */
textOutline = `DUNGEON OUTLINE FOR: ${dungeonData.config.name}
${dungeonData.config.startDate} to ${dungeonData.config.endDate} (${dungeonData.config.size} : ${dungeonData.config.algo})
--------------------------

${dm.methods.prettyTextCohorts(dungeonData.cohorts)}

`;        
    /* beautify ignore:end */
        if (save) {
            dm.methods.saveOutline(textOutline, dungeonData.config.name);
        }

        return textOutline


    } catch (e) {
        console.log('oops... the outline failed!');
        console.log(e);

    }


};

dm.methods.prettyTextCohorts = function(cohorts) {
    let finalTextString = ``;

    cohorts.forEach(function(cohort) {
        finalTextString += `COHORT: ${cohort.meta.cohortName.toUpperCase()}\n\n`;
        // journeys
        if (cohort.eventFlows) {
            finalTextString += `JOURNEYS:\n\n`;
            finalTextString += cohort.eventFlows.map(function(flow) {
                let flowString = `${flow.meta.flowName.toUpperCase()}: ${flow.meta.isFirstTime ? "(first-time)" : ""}${flow.meta.looseOrder ? "(loose order)" : ""}\n\n      ${flow.events.map((event) => {
                    let eventString = `${event.eventName.toLowerCase()}${Number(event.meta.frequency) > 1 ? " ("+event.meta.frequency.toString()+"x)" : ""}`;
                    let propString = ``;
                    if (event.properties) {
                    propString += `[${event.properties.map(prop => prop.propName).join(', ')}]`;
                    }
                    /* beautify preserve:start */
                    // prettier-ignore
                    return `${eventString} ${propString.toLowerCase()}`})
                .join('\n       ↓\n      ')}\n\n            ${flow.superProps.length > 0 ? "super props: " + flow.superProps.map(superProp => superProp.propName).join(' | ') : ""}\n`;
                return '   ' + flowString.toString();
            }).join('\n');
            /* beautify preserve:end */
            finalTextString += `\n`;
        }

        //random events

        if (cohort.randomEvents) {
            finalTextString += `\nRANDOM EVENTS:\n\n`;
            for (let randomEvent of cohort.randomEvents.events) {
                let propString = ``;
                if (randomEvent.properties) {
                    propString += `[${randomEvent.properties.map(prop => prop.propName).join(', ')}]`
                }
                finalTextString += `   ${randomEvent.eventName.toLowerCase()}   ${propString.toLowerCase()}\n`;
            }
            finalTextString += `\n`;
        }


        if (cohort.globalProps) {
            //globap props
            finalTextString += `\nGLOBAL PROPS:\n\n`;
            // finalTextString += '   ' + cohort.peopleProps.map(prop => prop.propName).join(' | ');
            for (let globalProp of cohort.globalProps) {
                finalTextString += `   ${globalProp.propName.toLowerCase()}\n`;
            }
            finalTextString += `\n`;


        }


        if (cohort.peopleProps) {
            //people props
            finalTextString += `\nPEOPLE PROPS:\n\n`;
            // finalTextString += '   ' + cohort.peopleProps.map(prop => prop.propName).join(' | ');
            for (let peopleProp of cohort.peopleProps) {
                finalTextString += `   ${peopleProp.propName.toLowerCase()}\n`;
            }
            finalTextString += `\n`;


        }

        finalTextString += `\n--------------------------\n\n`;

        //groups

    });
    return finalTextString;

};


//send to server
dm.methods.createDungeon = async function(dungeonData = {}) {
    //always tell the server who it is!
    dungeonData.creator = dm.uuid;
    let response = await fetch(`/createDungeon?uuid=${dm.uuid}`, {
        method: 'POST',
        mode: 'cors',
        cache: 'no-cache',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json'
        },
        redirect: 'follow',
        referrerPolicy: 'no-referrer',
        body: JSON.stringify(dungeonData)
    });

    return await response.text();
};

//shortcut method for sending events
dm.methods.sendEvent = function(eventName, data, target = document.querySelector('json-config')) {
    if (!target) {
        target = document;
    }

    let eventTemplate = new CustomEvent(eventName, {
        bubbles: true,
        composed: true,
        detail: data
    });
    target.dispatchEvent(eventTemplate);
};

//fake input events to trigger rendering
dm.methods.sendInput = function(targetNode) {
    const pseudoInput = new Event('input', {
        bubbles: true,
        cancelable: true,
    });
    targetNode.dispatchEvent(pseudoInput);
};

//quickly remove stuff
dm.methods.removeNodes = function(arrayOfNodes) {
    for (const node of arrayOfNodes) {
        node.remove();
    }

    return true;
};

//array shuffling
//https://stackoverflow.com/a/12646864/4808195
dm.methods.shuffle = function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }

    return array;
};

//random string makin'
//https://stackoverflow.com/a/1349426/4808195
dm.methods.makeId = function(length) {
    var result = [];
    var characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    var charactersLength = characters.length;
    for (var i = 0; i < length; i++) {
        result.push(characters.charAt(Math.floor(Math.random() *
            charactersLength)));
    }
    return result.join('');
};

//https://www.geeksforgeeks.org/how-to-clear-all-cookies-using-javascript/
dm.methods.clearCookies = function deleteCookies() {
    var allCookies = document.cookie.split(';');
    // The "expire" attribute of every cookie is 
    // Set to "Thu, 01 Jan 1970 00:00:00 GMT"
    for (var i = 0; i < allCookies.length; i++)
        document.cookie = allCookies[i] + "=;expires=" +
        new Date(0).toUTCString();

}

//explicitly clear cookies
dm.methods.clearCookies();


//https://stackoverflow.com/a/32135318/4808195
Element.prototype.appendBefore = function(element) {
    element.parentNode.insertBefore(this, element);
};


Element.prototype.appendAfter = function(element) {
    element.parentNode.insertBefore(this, element.nextSibling);
};

dm.json = function(data) {
    if (typeof data === 'string') {
        return JSON.parse(data)
    } else {
        return JSON.stringify(data)
    }
}