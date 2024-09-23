// get the cohort random HTML
fetch("./components/cohortRandom.html")
    .then(stream => stream.text())
    .then(text => defineCohortRandomEvents(text));

// put it on the page
function defineCohortRandomEvents(html) {
    class cohortRandom extends HTMLElement {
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

        //publish changes of data attr to <cohort-random>
        attributeChangedCallback(name, oldValue, newValue) {
            let event = new CustomEvent("cohortChange", {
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
            //elements
            const components = {
                addEventButton: root.querySelector('#addEvent'),
                container: root.querySelector('#randomWrapper'),
                collapseExpandButton: root.querySelector('#collapse'),
                listOfRandomEvents: root.querySelector('ul'),
                eventSummary: root.querySelector('#summary'),
                toggleAllSegmentsView: root.querySelector('#foldToggleAll'),
                randomizeAllChildProps: root.querySelector('#randomizeEverything')
            };

            //collpase/expand
            components.collapseExpandButton.addEventListener('click', collapseExpand, false);
            host.addEventListener('expandRandom', () => collapseExpand('expand'), false);
            host.addEventListener('collapseRandom', () => collapseExpand('collapse'), false);


            function collapseExpand(directive) {

                if (directive === "expand") {
                    components.listOfRandomEvents.classList.remove('collapsed');
                    components.eventSummary.classList.add('collapsed');
                } else if (directive === "collapse") {
                    components.listOfRandomEvents.classList.add('collapsed');
                    components.eventSummary.classList.remove('collapsed');
                } else {
                    components.listOfRandomEvents.classList.toggle('collapsed');
                    components.eventSummary.classList.toggle('collapsed');
                }
                //if the summary is not collapsed, build it
                if (!components.eventSummary.classList.contains('collapsed')) {
                    drawSummary();
                }

            }

            //folding up all segments
            components.toggleAllSegmentsView.addEventListener('click', () => {
                components.toggleAllSegmentsView.classList.toggle('inverted');
                let randomEvents = Array.from(root.querySelectorAll('single-event'));
                randomEvents.forEach((randomEvent) => {
                    dm.methods.sendEvent('foldSegments', {}, randomEvent);
                });
            })

            //randomize everything
            components.randomizeAllChildProps.addEventListener('click', ()=>{
                let flowEvents = Array.from(root.querySelectorAll('single-event'));
                flowEvents.forEach((flow) => {
                    dm.methods.sendEvent('randomizeSegments', {}, flow);
                });
              
            })

            function drawSummary() {
                //if the summary is not collapsed, build it
                components.eventSummary.innerHTML = ``;
                try {
                    let data = JSON.parse(host.getAttribute('data'))?.events;
                    if (data) {

                        let events = data.map(event => {
                            return {
                                eventName: event.eventName,
                                props: event.properties ? `[${event.properties.map(prop => prop.propName).join(', ')}]` : ``
                            };
                        });
                        events.forEach((event) => {
                            let randomEventLabel = document.createElement('SPAN');
                            randomEventLabel.classList.add("eventSummary");
                            randomEventLabel.innerText = event.eventName;
                            if (event.props) {
                                randomEventLabel.innerHTML += `<br/><span class="propSummary">${event.props}</span>`
                            }
                            components.eventSummary.appendChild(randomEventLabel);
                        });
                    }
                } catch (e) {
                    console.log('something is wrong with drawing random event summary');
                    console.log(e);
                }

            }

            //adding events to random
            components.addEventButton.addEventListener('click', function () {
                components.container.classList.remove('empty');
                let event = document.createElement('single-event');
                host.shadowRoot.querySelector('.randomEvents ul').appendChild(event);
                collapseExpand('expand');
            });

            //receiving eventUpdate from <single-event>
            host.addEventListener('eventUpdated', function () {
                updateDataFromChildren();
            });

            //receiving eventDelete from <single-event>
            host.addEventListener('eventDeleted', function (singleEvent) {
                singleEvent.composedPath()[0].remove();
                let newData = updateDataFromChildren();
                //hide if no events
                if (newData.length === 0) {
                    components.container.classList.add('empty');
                }
            });

            function updateDataFromChildren() {
                let events = Array.from(host.shadowRoot.querySelectorAll('single-event[data]'));

                //clear out attr if there's no data
                if (events.length === 0) {
                    host.removeAttribute('data');
                    return true;
                }

                let data = [];
                for (let event of events) {
                    let randomEventData = JSON.parse(event.getAttribute('data'));
                    let frequency = event.shadowRoot.querySelector('#eventVolume').value;
                    data.push({meta: {frequency: frequency}, ...randomEventData});
                    
                }

                
                //to do: give the user more control here
                let currentAlgo = JSON.parse(document.querySelector('dm-global-config').getAttribute('data')).algo;
                let allAlgos = {
                    "steadyGrowth" : {
                        chaosRate : [10, 25],
                        dailyChance : [50, 90]
                    },
                    "churnAndBurn" : {
                        chaosRate : [10, 25],
                        dailyChance : [1, 50]
                    },
                    "predictablePolly" : {
                        chaosRate : [5, 10],
                        dailyChance : [50, 75]
                    },
                    "utterChaos" : {
                        chaosRate : [50, 99],
                        dailyChance : [1, 99]
                    }
                }

                host.setAttribute('data', JSON.stringify({                    
                    meta: {
                        chaosRate: dm.methods.getRandomInt(...allAlgos[currentAlgo].chaosRate),
                        dailyChance: dm.methods.getRandomInt(...allAlgos[currentAlgo].dailyChance)
                    },
                    events: data
                }));

                return data;

            }

            //validation
            host.addEventListener('validateRandomEvents', validateRandom, false);

            function validateRandom() {
                host.removeAttribute('isValid');
                //tell each event to validate
                let allEventsInRandom = Array.from(root.querySelectorAll('single-event'));

                allEventsInRandom.forEach((event) => {
                    dm.methods.sendEvent('validateEvent', null, event);
                });

                //check to make sure all events are valid
                let allComponentsValid = [];

                for (let event of allEventsInRandom) {
                    allComponentsValid.push(event.getAttribute('isValid'));
                }

                //if everything is good - the the random events are good
                if (allComponentsValid.includes('fail')) {
                    host.setAttribute('isValid', 'fail');
                } else {
                    host.setAttribute('isValid', 'pass');
                }
            }


            //loading
            host.addEventListener('loadRandom', loadRandomEvents, false);

            function loadRandomEvents(randomEventDetail) {

                let randomEvents;
                if (randomEventDetail.detail) {
                    randomEvents = randomEventDetail.detail.events;
                    components.container.classList.remove('empty');
                } else {
                    randomEvents = [];
                }


                //get rid of existing <single-event> elements unless told not to!
                let allExistingEvent = Array.from(root.querySelectorAll('single-event'));
                dm.methods.removeNodes(allExistingEvent);

                //make a <single-event> component for each item in the data
                for (const randomEvent of randomEvents) {
                    let newRandomEvent = document.createElement('single-event');
                    host.shadowRoot.querySelector('.randomEvents ul').appendChild(newRandomEvent);

                    //tell <single-event> to load it's data
                    dm.methods.sendEvent("loadEvent", randomEvent, newRandomEvent);
                }

                //collapse all segments
                components.toggleAllSegmentsView.click();

                //collapse!
                components.collapseExpandButton.click();

                return true;

            }

            //load a single random event
            host.addEventListener('loadSingleRandom', loadSingleRandomEvent, false);

            function loadSingleRandomEvent(eventDetail) {
                let data = eventDetail.detail;

                let newRandomEvent = document.createElement('single-event');
                host.shadowRoot.querySelector('.randomEvents ul').appendChild(newRandomEvent);
                dm.methods.sendEvent("loadEvent", data, newRandomEvent);
                components.container.classList.remove('empty');

                drawSummary();
                return true;
            }

            //end of component
        }
    }

    customElements.define('cohort-random', cohortRandom);
}