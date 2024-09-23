// get the header
fetch("./components/singleProperty.html")
    .then(stream => stream.text())
    .then(text => defineSingleProp(text));

// put it on the page
function defineSingleProp(html) {
    class singleProp extends HTMLElement {
        constructor() {
            super();
            var shadow = this.attachShadow({
                mode: 'open'
            });
            shadow.innerHTML = html;
        }

        static get observedAttributes() {
            return ['data'];
        }

        attributeChangedCallback(name, oldValue, newValue) {
            let event = new CustomEvent("propUpdated", {
                bubbles: true,
                composed: true,
                detail: {
                    data: newValue,
                }

            });

            this.dispatchEvent(event);

        }


        disconnectedCallback() {


        }

        connectedCallback() {

            const root = this.shadowRoot;
            const host = root.host;

            //elements
            const components = {
                deletePropButton: root.querySelector('button#deleteProp'),
                duplicatePropButton: root.querySelector('button#duplicateProp'),
                propKey: root.querySelector('.key'),
                propValues: root.querySelector('.values'),
                propControls: root.querySelector('.propControls'),
                propList: root.querySelector('.propControls ul'),
                propDataType: root.querySelector('.propDataType'),
                randomizeButton: root.querySelector('#randomize'),
                hideSegmentsButton: root.querySelector('#hideSegments'),
                sendPropToButton: root.querySelector('#sendPropTo'),
                sendPropToDropDown: root.querySelector('#sendPropToDropDown'),
                loadPropFromButton: root.querySelector('#loadPropFrom'),
                loadPropFromDropDown: root.querySelector('#loadPropFromDropDown'),
                filterLoadPropListInput: root.querySelector('#filterList')
            };

            let diceChars = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

            //disable copying and loading if parent <single-event> is in the <event-pool>
            if (host.parentElement.parentNode.getRootNode().host.getAttribute('ispool')) {
                components.sendPropToButton.setAttribute('disabled', true);
                components.sendPropToButton.setAttribute('hidden', true);

                components.loadPropFromButton.setAttribute('disabled', true);
                components.loadPropFromButton.setAttribute('hidden', true);
            }

            //delete prop -
            components.deletePropButton.addEventListener('click', function() {
                let event = new CustomEvent("propDeleted", {
                    bubbles: true,
                    composed: true
                });
                host.dispatchEvent(event);

            });

            //duplicate prop +
            components.duplicatePropButton.addEventListener('click', function() {
                //duplicate node and data
                let duplicatedProp = host.cloneNode(true);
                let duplicatePropData = JSON.parse(duplicatedProp.getAttribute('data'));

                //add duplicate event to parent
                host.parentElement.insertBefore(duplicatedProp, host);

                let highlightSections = Array.from(duplicatedProp.shadowRoot.querySelectorAll('div'));
                for (let div of highlightSections) {
                    div.classList.add('highlight');
                    setTimeout(() => {
                        div.classList.remove('highlight');
                    }, 500);
                }
                dm.methods.sendEvent('loadProp', duplicatePropData, duplicatedProp);

            });

            //keyboard shortcut cmd+e to add new
            components.propKey.addEventListener('keydown', handleKeyboardShortcuts);
            components.propValues.addEventListener('keydown', handleKeyboardShortcuts);

            function handleKeyboardShortcuts(e) {
                var evt = window.event || e;

                if (evt.keyCode == 68 && evt.metaKey) {
                    e.preventDefault();
                    try {
                        components.deletePropButton.click();
                    } catch (e) {
                        throw new Error('delete prop keyboard shortcut failed');
                    }
                }


                if (evt.keyCode == 69 && evt.metaKey) {
                    try {
                        //for super props + pool
                        host.parentElement.parentElement.parentElement.querySelector('#addSuperProp').click();
                    } catch (error) {
                        try {
                            //for people props
                            host.parentElement.parentElement.parentElement.parentElement.querySelector('#addProp').click();
                        } catch (error) {
                            try {
                                //for journeys
                                host.getRootNode().querySelector('#addProp').click();
                            } catch (error) {
                                //for group props
                                try {
                                    host.parentElement.parentElement.parentElement.querySelector('#addGroupProp').click();
                                } catch (error) {

                                }
                            }
                        }
                    }


                }
            }

            //hide/show segments
            components.hideSegmentsButton.addEventListener('click', toggleSegmentsView);

            function toggleSegmentsView() {
                components.propList.classList.toggle('hide');
                components.hideSegmentsButton.classList.toggle('inverted');
            }

            //folding segment from other components
            host.addEventListener("foldSegments", hideAllSegments, false);

            function hideAllSegments() {
                components.hideSegmentsButton.click();
            }

            //randomize all sliders
            components.randomizeButton.addEventListener('click', randomizeProps);
            host.addEventListener('randomizeProps', randomizeProps, false);

            function randomizeProps(e) {
                let dieSelected = diceChars[dm.methods.getRandomInt(0, diceChars.length - 1)];
                let propType = components.propDataType.value;
                const allRangeInputs = Array.from(root.querySelectorAll('ul input'));
                for (let slider of allRangeInputs) {
                    try {
                        let min = Number(slider.getAttribute('min'));
                        let max = Number(slider.getAttribute('max'));
                        let randomValue = dm.methods.getRandomInt(min, max);
                        slider.value = randomValue;
                        slider.setAttribute('value', `${randomValue}`);
                        host.setAttribute('data', JSON.stringify(getPropData(propType)));

                        //update labels
                        let pseudoChangeEvent = new Event('input');
                        slider.dispatchEvent(pseudoChangeEvent);

                        //update die
                        components.randomizeButton.firstElementChild.innerText = dieSelected;
                    } catch (error) {
                        console.log('failed to randomize!');
                        console.log(error);
                    }
                }
            }

            //load prop from
            components.loadPropFromButton.addEventListener('click', (click) => {
                if (click.composedPath()[0].id === 'filterList') {
                    return;
                }
                try {
                    let existingElems = components.loadPropFromDropDown.querySelectorAll('a');
                    for (const elem of existingElems) {
                        elem.remove();
                    }
                    components.filterLoadPropListInput.value = "";
                    //components.loadPropFromDropDown.innerHTML = ``;
                    components.loadPropFromDropDown.classList.toggle("show");

                    let cohort = click.composedPath().filter(node => node.nodeName === 'single-cohort'.toUpperCase())[0];
                    let cohortData = JSON.parse(cohort.getAttribute('data'));
                    let {
                        randomEvents,
                        eventFlows,
                        peopleProps
                    } = cohortData;

                    if (randomEvents) {
                        randomEvents = randomEvents.events;
                    } else {
                        randomEvents = [];
                    }

                    if (eventFlows) {
                        eventFlows = eventFlows.map(flow => {
                            let flowSummary = {
                                events: flow.events,
                                source: flow.meta.flowName
                            };

                            if (flow.superProps) {
                                flowSummary.superProps = flow.superProps;
                            }

                            return flowSummary
                        });
                    } else {
                        eventFlows = [];
                    }

                    if (peopleProps) {
                        peopleProps = peopleProps.map((prop) => {
                            return {
                                prop: prop,
                                source: "People Props"
                            };
                        });
                    } else {
                        peopleProps = [];
                    }


                    let allProps = [];

                    eventFlows.forEach((flow) => {
                        flow.events.forEach((event) => {
                            if (event.properties) {
                                event.properties.forEach((prop) => {
                                    allProps.push({
                                        prop: prop,
                                        source: `<span class="redLabel">${event.eventName}</span> in <span class="redLabel">${flow.source !== "" ? flow.source : "{{NO NAME}}"} journey</span>`
                                    });
                                });
                            }
                        });

                        if (flow.superProps) {
                            flow.superProps.forEach((prop) => {
                                allProps.push({
                                    source: `<span class="redLabel">${flow.source !== "" ? flow.source : "{{NO NAME}}"} journey [super]</span>`,
                                    prop: prop
                                });
                            });
                        }
                    });

                    randomEvents.forEach((event) => {
                        if (event.properties) {
                            event.properties.forEach((prop) => {
                                allProps.push({
                                    prop: prop,
                                    source: `<span class="redLabel">${event.eventName}</span> in <span class="redLabel">random events</span>`
                                });
                            });
                        }
                    });

                    peopleProps.forEach((prop) => {
                        allProps.push({
                            source: `<span class="redLabel">people props</span>`,
                            prop: prop.prop
                        });
                    });
                    //dedupe
                    allProps = Array.from(new Set(allProps.map(JSON.stringify)), JSON.parse);

                    //alphabetize! https://stackoverflow.com/a/45544166/4808195
                    allProps = allProps.sort((a, b) => a.prop.propName.localeCompare(b.prop.propName));

                    //no empties
                    allProps = allProps.filter(prop => prop.prop.eventName !== "");

                    allProps.forEach((propSummary) => {
                        let data = propSummary.prop;
                        let loadFrom = document.createElement('a');
                        let propName = propSummary.prop.propName;
                        let propSource = propSummary.source;
                        loadFrom.innerHTML = `<span class="userPropLabel">${propName}</span> from ${propSource}`;
                        loadFrom.addEventListener('click', () => {
                            dm.methods.sendEvent('loadProp', data, host);
                        });
                        components.loadPropFromDropDown.appendChild(loadFrom);
                    });

                } catch (error) {
                    console.log('could not build load prop dropdown');
                    console.log(error);
                }
            });

            //close options modal when user clicks elsewhere
            window.addEventListener('click', function(event) {
                if (!event.composedPath().includes(components.loadPropFromButton) || !event.composedPath().includes()[0].id === 'filterList') {
                    if (components.loadPropFromDropDown.classList.contains('show')) {
                        components.loadPropFromDropDown.classList.remove('show');
                    }
                }
            });

            //search by filtering
            components.filterLoadPropListInput.addEventListener('input', function(input) {
                let searchTerms = input.target.value;
                let allNodes = Array.from(components.loadPropFromDropDown.querySelectorAll('a'));
                allNodes.forEach((node) => {
                    if (node.querySelector('span.userPropLabel').innerText.toLowerCase().includes(searchTerms.toLowerCase())) {
                        node.classList.remove('hide');
                        node.classList.add('show');
                    } else {
                        node.classList.add('hide');
                        node.classList.remove('show');
                    }
                })
            })


            //send prop to
            components.sendPropToButton.addEventListener('click', (click) => {
                try {
                    //clear the current dropdown and show it
                    components.sendPropToDropDown.innerHTML = ``;
                    components.sendPropToDropDown.classList.toggle("show");

                    //which componet is this <single-event> part of
                    let path = click.composedPath().map(node => node.nodeName).filter(x => x).map(name => name.toLowerCase());

                    //send to people props (as long as it ain't already one)
                    if (!path.includes('cohort-people')) {

                        let sendToPeople = document.createElement('a');
                        sendToPeople.innerHTML = `copy <span class="userPropLabel">${components.propKey.value}</span> to <span class="eventNameLabel">PEOPLE PROPS</span>`;
                        sendToPeople.addEventListener('click', function(clickEvent) {
                            clickEvent.preventDefault();
                            let propData = JSON.parse(host.getAttribute('data'));
                            let cohortPeopleProps = clickEvent.composedPath().filter(node => node.nodeName === 'single-cohort'.toUpperCase())[0].shadowRoot.querySelector('cohort-people');
                            dm.methods.sendEvent('loadSingleProp', propData, cohortPeopleProps);

                        });
                        components.sendPropToDropDown.appendChild(sendToPeople);

                    }

                    //send this event to another flow                    
                    let currentCohort = click.composedPath().filter(node => node.nodeName === 'single-cohort'.toUpperCase())[0];
                    let allRandomEvents = currentCohort.shadowRoot.querySelector('cohort-random').shadowRoot.querySelectorAll('single-event');
                    let allFlowNodes = Array.from(currentCohort.shadowRoot.querySelectorAll('cohort-flow')).map(flow => flow.shadowRoot.querySelectorAll('single-event'));
                    let allFlowEvents = [];
                    allFlowNodes.forEach((nodeList) => {
                        nodeList.forEach((node) => {
                            allFlowEvents.push(node);
                        });
                    });

                    let allEvents = [...allFlowEvents, ...allRandomEvents];

                    //if it's not a people or super prop, don't include current event
                    if (!path.includes('cohort-people') || host.parentNode.tagName === "UL") {
                        let currentEvent = click.composedPath().filter(node => node.nodeName === 'single-event'.toUpperCase())[0];
                        allEvents = allEvents.filter(event => event !== currentEvent);
                    }
                    //filter out empty events
                    allEvents = allEvents.filter(ev => JSON.parse(ev.getAttribute('data')));
                    allEvents.forEach(function(event) {
                        let sendToEvent = document.createElement('a');
                        let eventData = JSON.parse(event.getAttribute('data'));
                        let flowLabel;
                        try {
                            flowLabel = event.parentElement.parentElement.getRootNode().querySelector('span#inputFlowName').innerText;
                        } catch (e) {
                            flowLabel = `RANDOM`;
                        }
                        sendToEvent.innerHTML = `copy <span class="userPropLabel">${components.propKey.value}</span> to <span class="eventNameLabel">${eventData.eventName}</span> (<span class="flowLabel">${flowLabel}</span>)`;
                        sendToEvent.addEventListener('click', function(clickEvent) {
                            clickEvent.preventDefault();
                            let propData = JSON.parse(host.getAttribute('data'));
                            dm.methods.sendEvent('loadSingleProp', propData, event);
                        });

                        components.sendPropToDropDown.appendChild(sendToEvent);
                    });

                } catch (e) {
                    console.log(`failed to build prop options menu`);
                    console.log(e);
                }

            });

            // //close options modal when user clicks elsewhere
            // window.addEventListener('click', function(event) {
            //     if (!event.composedPath().includes(components.sendPropToButton)) {
            //         if (components.sendPropToDropDown.classList.contains('show')) {
            //             components.sendPropToDropDown.classList.remove('show');
            //         }
            //     }
            // });


            //helper to force input event when changing values with js
            function renderPropsValues(element, type = "input") {
                let event = new CustomEvent(type, {
                    bubbles: true,
                    composed: true
                });
                element.dispatchEvent(event);
            }

            //get data from all components
            function getPropData(type = "string") {
                try {
                    let templateMeta = {
                        "propName": "",
                        "dataType": ""
                    };

                    templateMeta.propName = components.propKey.value;
                    templateMeta.dataType = components.propDataType.value;

                    if (type === "date") {
                        try {
                            let propValues = components.propList.querySelector('div');
                            let min = propValues.querySelector('.leftLabel').innerText.trim();
                            let max = propValues.querySelector('.rightLabel').innerText.trim();
                            let middleValue = propValues.querySelector('input').value;
                            let middle = dayjs(min).add(middleValue, 'day').format('YYYY-MM-DD');

                            templateMeta.values = {
                                "first": min,
                                "last": max,
                                "middle": middle
                            };
                        } catch (e) {
                            //swallow errors :(
                        }

                    } else if (type === "number") {
                        try {

                            let propValues = components.propList.querySelector('div');
                            let median = propValues.querySelector('input').value;
                            let min = Number(propValues.querySelector('.leftLabel').innerText);
                            let max = Number(propValues.querySelector('.rightLabel').innerText);

                            templateMeta.values = {
                                "min": min,
                                "max": max,
                                "median": median,
                                "allowDecimals": false
                            };
                        } catch (e) {
                            //swallow errors :(
                        }

                    } else if (type !== "number") {
                        templateMeta.values = [];
                        let propValues = Array.from(components.propList.querySelectorAll('div'));
                        for (let prop of propValues) {
                            templateMeta.values.push({
                                "value": prop.querySelector('li').innerText.trim(),
								//"value": prop.querySelector('li').innerHTML.trim(),
                                "frequency": prop.querySelector('input').value
                            });
                        }
                        if (type === "list") {
                            templateMeta.medianListSize = dm.methods.getRandomInt(1, propValues.length);
                        }
                    }
                    //if there are props, show the randomizer
                    if (components.propList.childElementCount > 0) {
                        components.randomizeButton.classList.add('visible');
                        components.hideSegmentsButton.classList.add('visible');
                    } else {
                        components.randomizeButton.classList.remove('visible');
                        components.hideSegmentsButton.classList.remove('visible');
                    }

                    return templateMeta;
                } catch (e) {
                    console.log(`call to getPropData failed on type: ${type}`);
                    console.log(e);

                }
            }


            //listen for data type changes on the selector
            components.propDataType.addEventListener('input', function() {
                // components.propValues.value = "";
                if (this.value === "string") {
                    components.propValues.setAttribute('placeholder', 'values: (comma separated)');
                    components.propValues.disabled = false;
                }

                if (this.value === "number") {
                    components.propValues.setAttribute('placeholder', 'range: 1-N');
                    //keep the value if it's alreayd valid
                    try {
                        let potentiallyGoodValues = components.propValues.value.split('-');
                        if (potentiallyGoodValues.length === 2 && !isNaN(potentiallyGoodValues[0]) && !isNaN(potentiallyGoodValues[1])) {
                            components.propValues.value = components.propValues.value;
                        } else {
                            components.propValues.value = `1-10`;
                        }
                    } catch (e) {
                        components.propValues.value = `1-10`;
                    }

                    components.propValues.disabled = false;
                }

                //don't let ppl update bools
                if (this.value === "bool") {
                    components.propValues.value = "true, false";
                    components.propValues.disabled = true;

                }

                if (this.value === "list") {
                    components.propValues.setAttribute('placeholder', 'values (comma separated)');
                    components.propValues.disabled = false;
                }

                if (this.value === "date") {
                    components.propValues.setAttribute('placeholder', 'YYYY-MM-DD | YYYY-MM-DD');
                    components.propValues.disabled = false;
                    components.propValues.value = `2021-04-20 | 2021-05-20`;
                }

                renderPropsValues(components.propValues);
                renderPropsValues(components.propKey);
            });

            //listen for changes to the prop name
            components.propKey.addEventListener('input', function() {
                let propType = components.propDataType.value;
                //update data... or try to!
                try {
                    host.setAttribute('data', JSON.stringify(getPropData(propType)));
                } catch (e) {}

            });

            //handle property value updates by data type
            components.propValues.addEventListener('input', function() {
                components.propList.innerHTML = "";
                let selectedDataType = components.propDataType.value;

                if (selectedDataType === "string") {
                    handleStrings(this);
                }

                if (selectedDataType === "number") {
                    handleNumbers(this);

                }

                if (selectedDataType === "list") {
                    handleStrings(this);
                }

                if (selectedDataType === "bool") {
                    handleStrings(this);
                }

                if (selectedDataType === "date") {
                    handleDates(this);
                }

                //update data
                host.setAttribute('data', JSON.stringify(getPropData(selectedDataType)));
            });

            //handle strings
            function handleStrings(element, dontRandomize = true) {
                let values = element.value.trim().split(',');

                if (values.length > 0 && values[0] !== "") {
                    for (let value of values) {
                        let valueDiv = document.createElement("DIV");
                        let listItem = document.createElement("LI");
                        let textnode = document.createTextNode(value);
                        let slider = document.createElement("INPUT");
                        slider.addEventListener('change', function(e) {
                            this.setAttribute('value', e.currentTarget.value);
                            // this.dontRandom = dontRandomize;
                            host.setAttribute('data', JSON.stringify(getPropData("string")));
                        });
                        slider.setAttribute('type', 'range');
                        slider.setAttribute('min', '1');
                        slider.setAttribute('max', '100');
                        slider.setAttribute('value', '25');
                        valueDiv.appendChild(listItem);
                        listItem.appendChild(textnode);
                        valueDiv.appendChild(slider);
                        components.propList.appendChild(valueDiv);
                    }
                }
            }

            //handle numbers
            function handleNumbers(element) {
                let values = element.value.split('-');

                if (values.length === 2 && values[1] !== "") {
                    let valueDiv = document.createElement("DIV");
                    let lowerBound = Number(values[0]);
                    let upperBound = Number(values[1]);
                    let template = `<li><span class="topLabel">mode<div class="tooltip">?
                            <span class="tooltiptext small optionTip">selected number will occur most frequently</span>
                        </div></span></li>
    <span class="leftLabel">${lowerBound}</span>    
    <input type="range" class="big" min="${lowerBound}" max="${upperBound}" value="${((lowerBound + upperBound)/2).toFixed()}" oninput="event.target.nextElementSibling.nextElementSibling.innerText = this.value">
    <span class="rightLabel">${upperBound}</span>
    <div name="valueOutput" id="valueOutput" class="valueOutput"></div>`;

                    valueDiv.innerHTML = template;
                    valueDiv.querySelector('input').addEventListener('change', function(e) {
                        this.setAttribute('value', e.currentTarget.value);
                        host.setAttribute('data', JSON.stringify(getPropData("number")));
                    });
                    components.propList.appendChild(valueDiv);
                }
            }


            //dates
            function handleDates(element) {
                let values = element.value.split('|');

                //make sure we have two things
                if (values.length === 2 && values[1] !== "") {
                    //make sure both are valid dates
                    //https://day.js.org/docs/en/parse/string-format
                    if (dayjs(values[0], 'YYYY-MM-DD', true).isValid() && dayjs(values[1], 'YYYY-MM-DD', true).isValid() && element.value.match(/-/g).length === 4) {

                        try {
                            let valueDiv = document.createElement("DIV");

                            let lowerBoundLabel = values[0].trim();
                            let lowerBoundValue = 0;

                            let upperBoundLabel = values[1].trim();
                            let upperBoundValue = Math.abs(dayjs(lowerBoundLabel).diff(upperBoundLabel, 'day'));

                            let template = `<li><span class="topLabel">middle<div class="tooltip">?
                            <span class="tooltiptext small optionTip">selected data will be in the middle of the range</span>
                        </div></span></li>
    <span class="leftLabel">${lowerBoundLabel}</span>    
    <input type="range" class="big" min="${lowerBoundValue}" max="${upperBoundValue}" value="${((lowerBoundValue + upperBoundValue)/2).toFixed()}" oninput="event.target.nextElementSibling.nextElementSibling.innerText = dayjs(this.previousElementSibling.innerText).add(Number(this.value), 'd').format('YYYY-MM-DD')">
    <span class="rightLabel">${upperBoundLabel}</span>
    <div name="valueOutput" id="valueOutput" class="valueOutput"></div>`;

                            valueDiv.innerHTML = template;
                            valueDiv.querySelector('input').addEventListener('change', function(e) {
                                this.setAttribute('value', e.currentTarget.value);
                                host.setAttribute('data', JSON.stringify(getPropData("date")));
                            });
                            components.propList.appendChild(valueDiv);
                        } catch (e) {
                            //swallow errors
                        }
                    }
                }

            }


            host.addEventListener('loadProp', loadPropData, false);

            function loadPropData(propDetail) {
                let propData = propDetail.detail;

                //explcitily set values

                components.propDataType.value = propData.dataType;
                components.propKey.value = propData.propName;



                //handle input box depending on data type
                if (propData.dataType === "number") {
                    let propDataValues = `${propData.values.min}-${propData.values.max}`;
                    components.propValues.value = propDataValues;
                } else if (propData.dataType === "date") {
                    let propDataValues = `${propData.values.first} | ${propData.values.last}`;
                    components.propValues.value = propDataValues;
                } else {
                    /* beautify ignore:start */
                    let propDataValues = propData.values.map((propObj)=>{return propObj.value}).join(', ').trim();
                    /* beautify ignore:end */
                    components.propValues.value = propDataValues;
                }


                //fire a fake input event to trigger data binding; do something special for bools
                if (propData.dataType === "bool") {
                    const psuedoInputBool = new Event('input', {
                        bubbles: true,
                        cancelable: true,
                    });
                    components.propDataType.dispatchEvent(psuedoInputBool);
                }

                const psuedoInputKeys = new Event('input', {
                    bubbles: true,
                    cancelable: true,
                });
                components.propKey.dispatchEvent(psuedoInputKeys);

                const pseudoInputValues = new Event('input', {
                    bubbles: true,
                    cancelable: true,
                });
                components.propValues.dispatchEvent(pseudoInputValues);


                //move all the sliders to the right place                
                let allValues = propData.values;

                //numbers
                if (propData.dataType === "number") {
                    let slider = root.querySelector('input[type=range]');
                    slider.value = propData.values.median;
                    host.setAttribute('data', JSON.stringify(getPropData("number")));
                }

                //dates
                else if (propData.dataType === "date") {
                    //ugh... do nothing?
                    host.setAttribute('data', JSON.stringify(getPropData("date")));
                }

                //strings, lists, and bool sliders all behave the same
                else {
                    let allSliders = Array.from(root.querySelectorAll('input[type=range]'));

                    allSliders.forEach(function(slider, index) {
                        let sliderLabel = slider.previousSibling.innerText;
                        let sliderData = allValues[index];
                        //let sliderData = allValues.find(propValues => propValues.value === sliderLabel);
                        slider.value = sliderData.frequency;
                    });

                    host.setAttribute('data', JSON.stringify(getPropData()));

                }


                return true;

            }

            host.addEventListener('validateProp', validatePropData, false);

            function validatePropData(propDetail) {
                host.removeAttribute('isValid');
                root.querySelector('div.prop').classList.remove('invalid');
                let areTextBoxesEmpty = false;
                //all prop keys must have a name
                if (components.propKey.value === "") {
                    host.setAttribute('isValid', 'fail');
                    components.propKey.classList.add('invalid');
                    areTextBoxesEmpty = true;
                } else {
                    components.propKey.classList.remove('invalid');
                }

                //all prop values must exist                
                if (components.propValues.value === "") {
                    host.setAttribute('isValid', 'fail');
                    components.propValues.classList.add('invalid');
                    areTextBoxesEmpty = true;
                } else {
                    components.propValues.classList.remove('invalid');
                }

                if (areTextBoxesEmpty) {
                    return false;
                }

                //the data object gotta be right
                try {
                    let data = JSON.parse(host.getAttribute('data'));
                    let type = data.dataType;
                    //strings, lists, bools
                    if (type.includes('string') || type.includes('list') || type.includes('bool')) {
                        if (!Array.isArray(data.values)) {
                            host.setAttribute('isValid', 'fail');
                            components.propValues.classList.add('invalid');
                        } else {
                            host.setAttribute('isValid', 'pass');
                            components.propValues.classList.remove('invalid');
                        }
                    }

                    //numbers
                    else if (type.includes('number')) {
                        //https://stackoverflow.com/a/48653724/4808195
                        let requiredProps = ['min', 'max', 'median'];
                        let hasAllRequiredProps = requiredProps.every((prop) => {
                            return data.values.hasOwnProperty(prop);
                        });

                        let allValuesNumbers = requiredProps.every((prop) => {
                            return !isNaN(data.values[prop]) && data.values[prop] !== null;
                        });

                        //do the keys exist?
                        if (!hasAllRequiredProps) {
                            host.setAttribute('isValid', 'fail');
                            components.propValues.classList.add('invalid');
                        } else {
                            host.setAttribute('isValid', 'pass');
                            components.propValues.classList.remove('invalid');

                        }

                        //are the values numbers?
                        if (!allValuesNumbers) {
                            host.setAttribute('isValid', 'fail');
                            components.propValues.classList.add('invalid');
                        } else {
                            host.setAttribute('isValid', 'pass');
                            components.propValues.classList.remove('invalid');
                        }

                    }

                    //dates
                    else if (type.includes('date')) {
                        let requiredProps = ['first', 'middle', 'last'];
                        let hasAllRequiredProps = requiredProps.every(prop => data.values.hasOwnProperty(prop));

                        //do the keys exist?
                        if (!hasAllRequiredProps) {
                            host.setAttribute('isValid', 'fail');
                            components.propValues.classList.add('invalid');
                        } else {
                            host.setAttribute('isValid', 'pass');
                            components.propValues.classList.remove('invalid');

                        }


                    } else {
                        throw new Error('no data type');
                    }

                }
                //if anything fails, fail the whole thing
                catch (e) {
                    host.setAttribute('isValid', 'fail');
                    root.querySelector('div.prop').classList.add('invalid');
                }

            }

            //end of component
        }
    }

    customElements.define('single-prop', singleProp);
}