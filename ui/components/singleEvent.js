// get the singleCohort
fetch("./components/singleEvent.html")
    .then(stream => stream.text())
    .then(text => defineSingleEvent(text));

// put it on the page
function defineSingleEvent(html) {
    class SingleEvent extends HTMLElement {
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
            let event = new CustomEvent("eventUpdated", {
                bubbles: true,
                composed: true,
                detail: {
                    data: newValue,
                }

            });

            this.dispatchEvent(event);

        }

        connectedCallback() {
            const root = this.shadowRoot;
            const host = root.host;
            const components = {
                eventName: root.querySelector('input'),
                addProp: root.querySelector('#addProp'),
                removeEvent: root.querySelector('#removeEvent'),
                moveUp: root.querySelector('#moveUp'),
                moveDown: root.querySelector('#moveDown'),
                sendEventToButton: root.querySelector('#sendEventTo'),
                sendEventToDropDown: root.querySelector('#sendEventToDropDown'),
                loadEventFromButton: root.querySelector('#loadEventFrom'),
                loadEventFromDropDown: root.querySelector('#loadEventFromDropDown'),
                duplicateEventButton: root.querySelector('#duplicateEvent'),
                randomizeButton: root.querySelector('#randomize'),
                hideSegmentsButton: root.querySelector('#hideSegments'),
                eventFrequency: root.querySelector('#eventVolume'),
                filterLoadEventListInput: root.querySelector('#filterList')

            };


            //if the event is in the event pool, disable certain controls
            if (host.getAttribute('isPool')) {
                components.loadEventFromButton.disabled = true;
                components.sendEventToButton.disabled = true;
                components.moveUp.disabled = true;
                components.moveDown.disabled = true;

                components.loadEventFromButton.setAttribute('hidden', true);
                components.sendEventToButton.setAttribute('hidden', true);
                components.moveUp.setAttribute('hidden', true);
                components.moveDown.setAttribute('hidden', true);
                components.randomizeButton.classList.remove('shittyPaddingFix');
                components.hideSegmentsButton.classList.remove('shittyPaddingFix');
            }

            //adding props
            components.addProp.addEventListener('click', () => {
                let prop = document.createElement('single-prop');
                host.shadowRoot.querySelector('.allProps').appendChild(prop);
            });

            //removing events
            components.removeEvent.addEventListener('click', () => {
                let event = new Event("eventDeleted", {
                    bubbles: true,
                    composed: true
                });
                host.dispatchEvent(event);
            });

            //moving events up
            components.moveUp.addEventListener('click', () => {
                try {
                    let aboveEvent = host.previousElementSibling;
                    if (aboveEvent) {
                        let parentNode = host.parentElement;
                        let duplicatedEventNode = host.cloneNode(true);
                        let duplicateEventData = JSON.parse(duplicatedEventNode.getAttribute('data'));
                        parentNode.insertBefore(duplicatedEventNode, aboveEvent);
                        host.remove();

                        let highlightSections = Array.from(duplicatedEventNode.shadowRoot.querySelectorAll('div'));
                        for (let div of highlightSections) {
                            div.classList.add('highlight');
                            setTimeout(() => {
                                div.classList.remove('highlight');
                            }, 500);
                        }
                        dm.methods.sendEvent('loadEvent', duplicateEventData, duplicatedEventNode);
                    }
                } catch (e) {}

            });

            //moving events down        
            components.moveDown.addEventListener('click', () => {
                try {
                    let belowEvent = host.nextElementSibling;
                    if (belowEvent) {
                        let parentNode = host.parentElement;
                        let duplicatedEventNode = host.cloneNode(true);
                        let duplicateEventData = JSON.parse(duplicatedEventNode.getAttribute('data'));
                        insertAfter(duplicatedEventNode, belowEvent);
                        host.remove();

                        let highlightSections = Array.from(duplicatedEventNode.shadowRoot.querySelectorAll('div'));
                        for (let div of highlightSections) {
                            div.classList.add('highlight');
                            setTimeout(() => {
                                div.classList.remove('highlight');
                            }, 500);
                        }
                        dm.methods.sendEvent('loadEvent', duplicateEventData, duplicatedEventNode);
                    }
                } catch (e) {}

            });

            //setting data attr
            components.eventName.addEventListener('input', function() {
                let oldData = host.getAttribute('data');
                let eventName = this.value;

                if (oldData !== null) {
                    let newData = JSON.parse(oldData);
                    newData.eventName = eventName;
                    host.setAttribute('data', JSON.stringify(newData));
                } else {
                    host.setAttribute('data', JSON.stringify({
                        "eventName": eventName
                    }));
                }
            });

            //helper since JS has no insert after
            function insertAfter(newNode, existingNode) {
                existingNode.parentNode.insertBefore(newNode, existingNode.nextSibling);
            }

            //duplicate event
            components.duplicateEventButton.addEventListener('click', duplicateEvent, false);

            function duplicateEvent() {
                //duplicate node and data
                let duplicatedEvent = host.cloneNode(true);
                let duplicateEventData = JSON.parse(duplicatedEvent.getAttribute('data'));

                //add duplicate event to parent
                insertAfter(duplicatedEvent, host);

                let highlightSections = Array.from(duplicatedEvent.shadowRoot.querySelectorAll('div'));
                for (let div of highlightSections) {
                    div.classList.add('highlight');
                    setTimeout(() => {
                        div.classList.remove('highlight');
                    }, 500);
                }
                dm.methods.sendEvent('loadEvent', duplicateEventData, duplicatedEvent);

            }

            //load event from
            components.loadEventFromButton.addEventListener('click', (click) => {
                if (click.composedPath()[0].id === 'filterList') {
                    return;
                }
                try {
                    //remove existing elements
                    let existingElems = components.loadEventFromDropDown.querySelectorAll('a');
                    for (const elem of existingElems) {
                        elem.remove();
                    }
                    components.filterLoadEventListInput.value = "";
                    //components.loadEventFromDropDown.innerHTML = ``;
                    components.loadEventFromDropDown.classList.toggle("show");

                    let eventPool = JSON.parse(document.querySelector('dm-event-pool').getAttribute('data'));

                    let cohort = click.composedPath().filter(node => node.nodeName === 'single-cohort'.toUpperCase())[0];
                    let cohortData = JSON.parse(cohort.getAttribute('data'));
                    let {
                        randomEvents,
                        eventFlows
                    } = cohortData;



                    if (randomEvents) {
                        randomEvents = randomEvents.events;
                    } else {
                        randomEvents = [];
                    }

                    if (eventFlows) {
                        eventFlows = eventFlows.map(flow => {
                            return {
                                events: flow.events,
                                source: flow.meta.flowName
                            };
                        });
                    } else {
                        eventFlows = [];
                    }


                    let allEvents = [];
                    if (eventPool) {
                        if (eventPool.events) {
                            eventPool.events.forEach((event) => {
                                allEvents.push({
                                    event: event,
                                    source: "event pool"
                                })
                            })
                        }
                    }

                    eventFlows.forEach((flow) => {
                        flow.events.forEach((event) => {
                            allEvents.push({
                                event: event,
                                source: `${flow.source !== "" ? flow.source : "{{NO NAME}}"} journey`
                            });
                        });
                    });
                    randomEvents.forEach((event) => {
                        allEvents.push({
                            event: event,
                            source: "random"
                        });
                    });

                    //dedupe
                    allEvents = Array.from(new Set(allEvents.map(JSON.stringify)), JSON.parse);

                    //alphabetize! 
                    allEvents = allEvents.sort((a, b) => a.event.eventName.localeCompare(b.event.eventName));

                    //no empties
                    allEvents = allEvents.filter(event => event.event.eventName !== "");

                    allEvents.forEach((eventSummary) => {
                        let data = eventSummary.event;
                        let loadFrom = document.createElement('a');
                        let eventName = eventSummary.event.eventName;
                        let eventSource = eventSummary.source;
                        loadFrom.innerHTML = `<span class="userEventLabel">${eventName}</span> from <span class="flowEventLabel">${eventSource}</span>`;
                        //make event pool stuffs a different color
                        if (eventSource.includes('event pool')) {
                            loadFrom.classList.add('fromPool')
                        }
                        loadFrom.addEventListener('click', () => {
                            dm.methods.sendEvent('loadEvent', data, host);
                        });
                        components.loadEventFromDropDown.appendChild(loadFrom);
                    });

                } catch (error) {
                    console.log('could not build load event dropdown');
                    console.log(error);
                }
            });

            //close options modal when user clicks elsewhere
            window.addEventListener('click', function(event) {
                if (!event.composedPath().includes(components.loadEventFromButton) || !event.composedPath().includes()[0].id === 'filterList') {
                    if (components.loadEventFromDropDown.classList.contains('show')) {
                        components.loadEventFromDropDown.classList.remove('show');
                    }

                }
            });

            //search by filtering
            components.filterLoadEventListInput.addEventListener('input', function(input) {
                let searchTerms = input.target.value;
                let allNodes = Array.from(components.loadEventFromDropDown.querySelectorAll('a'));
                allNodes.forEach((node) => {
                    if (node.querySelector('span.userEventLabel').innerText.toLowerCase().includes(searchTerms.toLowerCase())) {
                        node.classList.remove('hide');
                        node.classList.add('show');
                    } else {
                        node.classList.add('hide');
                        node.classList.remove('show');
                    }
                })
            })


            //send event to
            components.sendEventToButton.addEventListener('click', (click) => {
                try {
                    //clear the current dropdown and show it
                    components.sendEventToDropDown.innerHTML = ``;
                    components.sendEventToDropDown.classList.toggle("show");

                    //which component is this <single-event> part of
                    let path = click.composedPath().map(node => node.nodeName).filter(x => x).map(name => name.toLowerCase());

                    //send to event pool
                    let sendToPool = document.createElement('a')
                    sendToPool.innerHTML = `copy <span class="userEventLabel">${components.eventName.value}</span> to <span class="pool">EVENT POOL</span>`
                    sendToPool.addEventListener('click', function(clickEvent) {
                        clickEvent.preventDefault();
                        let eventData = JSON.parse(host.getAttribute('data'));
                        let eventPool = document.querySelector('dm-event-pool');
                        dm.methods.sendEvent('loadSingle', eventData, eventPool);
                    });
                    components.sendEventToDropDown.appendChild(sendToPool);

                    if (path.includes('cohort-flow')) {
                        //send this event to random
                        let sendToRandom = document.createElement('a');
                        sendToRandom.innerHTML = `copy <span class="userEventLabel">${components.eventName.value}</span> to RANDOM EVENTS`;
                        sendToRandom.addEventListener('click', function(clickEvent) {
                            clickEvent.preventDefault();
                            let eventData = JSON.parse(host.getAttribute('data'));
                            let cohortRandomEvents = clickEvent.composedPath().filter(node => node.nodeName === 'single-cohort'.toUpperCase())[0].shadowRoot.querySelector('cohort-random');
                            dm.methods.sendEvent('loadSingleRandom', eventData, cohortRandomEvents);

                        });
                        components.sendEventToDropDown.appendChild(sendToRandom);

                    }

                    //send this event to another flow
                    let currentFlow = click.composedPath().filter(node => node.nodeName === 'cohort-flow'.toUpperCase())[0];
                    let allFlows = Array.from(click.composedPath()
                            .filter(node => node.nodeName === 'single-cohort'.toUpperCase())[0]
                            .shadowRoot.querySelectorAll('cohort-flow'))
                        .filter(flow => flow !== currentFlow)
                        .filter(flow => JSON.parse(flow.getAttribute('data')));


                    allFlows.forEach(function(eventFlow) {
                        let sendToFlow = document.createElement('a');
                        let flowData = JSON.parse(eventFlow.getAttribute('data'));
                        sendToFlow.innerHTML = `copy <span class="userEventLabel">${components.eventName.value}</span> TO <span class="flowEventLabel">${flowData.meta.flowName !== "" ? flowData.meta.flowName : "{{ NO NAME }}"} journey</span>`;
                        sendToFlow.addEventListener('click', function(clickEvent) {
                            clickEvent.preventDefault();
                            let eventData = JSON.parse(host.getAttribute('data'));
                            dm.methods.sendEvent('loadSingleEvent', eventData, eventFlow);
                        });

                        components.sendEventToDropDown.appendChild(sendToFlow);
                    });


                } catch (e) {
                    console.log(`failed to build event options menu`);
                    console.log(e);
                }

            });

            // //close options modal when user clicks elsewhere
            // window.addEventListener('click', function(event) {
            //     if (!event.composedPath().includes(components.sendEventToButton)) {
            //         if (components.sendEventToDropDown.classList.contains('show')) {
            //             components.sendEventToDropDown.classList.remove('show');
            //         }
            //     }
            // });

            //receiving a propUpdate from child props
            host.addEventListener('propUpdated', function(propUpdated) {
                updateDataFromChildren();
            });

            //receiving a propDelete from child props
            host.addEventListener('propDeleted', function(singleProp) {
                singleProp.composedPath()[0].remove();
                updateDataFromChildren();
            });

            //setting data attr
            function updateDataFromChildren() {
                let props = Array.from(host.shadowRoot.querySelectorAll('single-prop'));
                if (props.length > 0) {
                    let data = [];
                    for (let prop of props) {
                        data.push(JSON.parse(prop.getAttribute('data')));
                    }
                    host.setAttribute('data', JSON.stringify({
                        "eventName": components.eventName.value,
                        "properties": data
                    }));
                } else {
                    host.setAttribute('data', JSON.stringify({
                        "eventName": components.eventName.value
                    }));
                }

                showRandomAndHideControls();
            }

            //showing/hiding randomizer
            function showRandomAndHideControls() {
                let data = JSON.parse(host.getAttribute('data'));
                if (data.properties) {
                    components.randomizeButton.classList.add('visible');
                    components.hideSegmentsButton.classList.add('visible');
                } else {
                    components.randomizeButton.classList.remove('visible');
                    components.hideSegmentsButton.classList.remove('visible');
                }
            }

            //randomize all props
            host.addEventListener('randomizeSegments', randomizeAllChildProps, false);
            components.randomizeButton.addEventListener('click', randomizeAllChildProps, false);

            function randomizeAllChildProps(click) {
                let container = root.querySelector('.allProps');
                let allChildProps = Array.from(container.querySelectorAll('single-prop'));
                allChildProps.forEach((singleProp) => {
                    singleProp.shadowRoot.querySelector('#randomize').click();
                });
            }

            host.addEventListener("foldSegments", hideAllSegments, false);
            //hide all prop segments
            components.hideSegmentsButton.addEventListener('click', hideAllSegments, false);

            function hideAllSegments(click) {
                let container = root.querySelector('.allProps');
                let allChildProps = Array.from(container.querySelectorAll('single-prop'));
                allChildProps.forEach((singleProp) => {
                    singleProp.shadowRoot.querySelector('#hideSegments').click();
                });

                components.hideSegmentsButton.classList.toggle('inverted');
            }

            //keyboard shortcut cmd+e to add cmd+d to delete
            components.eventName.addEventListener('keydown', handleKeyboardShortcuts, false);

            function handleKeyboardShortcuts(e) {
                var evt = window.event || e;

                if (evt.keyCode == 68 && evt.metaKey) {
                    e.preventDefault();
                    try {
                        components.removeEvent.click();
                    } catch (e) {
                        throw new Error('delete event keyboard shortcut failed');
                    }
                }

                if (evt.keyCode == 69 && evt.metaKey) {

                    try {
                        host.parentElement.parentElement.parentElement.parentElement.querySelector('#addEvent').click();
                    } catch (error) {
                        console.log(error);
                        throw new Error('add event keyboard shortcut failed');
                    }



                }



            }

            //loading data
            host.addEventListener('loadEvent', loadEventData, false);

            function loadEventData(eventDetail) {
                let eventData = eventDetail.detail || {};
                let properties = eventData.properties;
                let propertiesDiv = root.querySelector('.allProps');

                //set event name
                components.eventName.value = eventData.eventName || "";

                //if we have frequency, set that too
                try {
                    components.eventFrequency.value = eventData.meta.frequency;
                    dm.methods.sendEvent('input', {}, components.eventFrequency);
                } catch (e) {
                    //no frequency with this event...
                }

                //if the event has props, create a property for each event and tell it to load data
                if (properties) {
                    for (const prop of properties) {
                        let newProperty = document.createElement('single-prop');
                        propertiesDiv.appendChild(newProperty);
                        dm.methods.sendEvent("loadProp", prop, newProperty);
                    }
                } else {
                    //fire a fake input event to trigger data binding
                    //fire an input event to render data
                    const psuedoInput = new Event('input', {
                        bubbles: true,
                        cancelable: true,
                    });
                    components.eventName.dispatchEvent(psuedoInput);
                }
            }

            host.addEventListener('loadSingleProp', loadSingleProp, false);

            function loadSingleProp(propDetail) {
                let newProperty = document.createElement('single-prop');
                let propertiesDiv = root.querySelector('.allProps');
                propertiesDiv.appendChild(newProperty);
                dm.methods.sendEvent("loadProp", propDetail.detail, newProperty);
            }




            //validating data
            host.addEventListener('validateEvent', validateEventData, false);

            function validateEventData(eventDetail) {
                host.removeAttribute('isValid');

                //every event must have a name!
                if (components.eventName.value === "") {
                    host.setAttribute('isValid', 'fail');
                }

                //every event must have data!                
                try {
                    let data = JSON.parse(host.getAttribute('data'));
                    if (data.eventName) {
                        host.setAttribute('isValid', 'pass');
                    } else {
                        host.setAttribute('isValid', 'fail');
                    }

                } catch (e) {
                    host.setAttribute('isValid', 'fail');
                }

                //make it read if it's bad
                if (host.getAttribute('isValid').includes('fail')) {
                    components.eventName.classList.add('invalid');
                } else {
                    components.eventName.classList.remove('invalid');
                    host.setAttribute('isValid', 'pass');
                }

                //tell each prop to validate
                let allPropsInEvent = Array.from(root.querySelectorAll('single-prop'));
                allPropsInEvent.forEach((prop) => {
                    dm.methods.sendEvent('validateProp', null, prop);
                });

                let allComponentsValid = [];

                for (let prop of allPropsInEvent) {
                    allComponentsValid.push(prop.getAttribute('isValid'));
                }

                //the event fails if any of the props fail, don't make it red
                if (allComponentsValid.includes('fail')) {
                    host.setAttribute('isValid', 'fail');
                }
            }

            //random events should have a volume selector            
            if (this.getRootNode().host.tagName.toLowerCase() === "cohort-random") {
                let frequencySelector = root.querySelector('#eventFrequency');
                let frequencyLabel = root.querySelector('.sliderValueLabel');
                frequencySelector.style.display = "inline-block";
                frequencyLabel.style.display = "inline-block";
                frequencySelector.addEventListener("input", (e) => {
                    //update label
                    let currentValue = Number(e.target.value) || 600;
                    let currentEventName = root.querySelector('#eventContainer input').value;
                    if (currentValue <= 200) {
                        frequencyLabel.innerText = `${currentEventName} almost never performed`
                    } else if (currentValue <= 400) {
                        frequencyLabel.innerText = `${currentEventName} rarely performed`

                    } else if (currentValue <= 600) {
                        frequencyLabel.innerText = `${currentEventName} sometimes performed`
                    } else if (currentValue <= 800) {
                        frequencyLabel.innerText = `${currentEventName} frequently performed`
                    } else if (currentValue <= 1000) {
                        frequencyLabel.innerText = `${currentEventName} very frequently perfomed`
                    } else {
                        frequencyLabel.innerText = `${currentEventName} almost always performed`
                    }

                    updateDataFromChildren();
                })

                //pseudo input event to trigger label update on init
                dm.methods.sendEvent('input', {}, frequencySelector);

            }

            // journeys get a frequency selector too!
            if (this.getRootNode().host.tagName.toLowerCase() === "cohort-flow") {
                let frequencySelector = root.querySelector('#eventFrequency');
                let frequencyLabel = root.querySelector('.sliderValueLabel');
                frequencySelector.style.display = "inline-block";
                frequencyLabel.style.display = "inline-block";
                frequencyLabel.previousElementSibling.value = '1';
                frequencyLabel.previousElementSibling.max = '10';
                frequencySelector.addEventListener("input", (e) => {
                    //update label
                    let currentValue = Number(e.target.value) || 1;
                    let currentEventName = root.querySelector('#eventContainer input').value;
                    if (currentValue === 1) {
                        frequencyLabel.innerText = `don't repeat ${currentEventName}`
                    } else {
                        frequencyLabel.innerText = `repeat ${currentEventName} up to ${currentValue} times`
                    }
                    updateDataFromChildren();
                })

                //pseudo input event to trigger label update on init
                dm.methods.sendEvent('input', {}, frequencySelector);

            }

            //end component functionality

        }
    }

    customElements.define('single-event', SingleEvent);
}