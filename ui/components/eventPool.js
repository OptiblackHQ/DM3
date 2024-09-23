// get the cohort random HTML
fetch("./components/eventPool.html")
    .then(stream => stream.text())
    .then(text => defineEventPool(text));

// put it on the page
function defineEventPool(html) {
    class eventPool extends HTMLElement {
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

        //publish changes of data attr to <dm-event-pool>
        attributeChangedCallback(name, oldValue, newValue) {
            dm.methods.sendEvent('updatejson', {});

        }

        connectedCallback() {
            const root = this.shadowRoot;
            const host = root.host;
            //elements
            const components = {
                addEventButton: root.querySelector('#addEvent'),
                container: root.querySelector('#eventPoolWrapper'),
                collapseExpandButton: root.querySelector('#collapse'),
                listOfEventPool: root.querySelector('ul'),
                eventSummary: root.querySelector('#summary'),
                hideShowButton: root.querySelector('#toggle'),
                mainContainer: root.querySelector('#mainContainer'),
                toggleAllSegmentsView: root.querySelector('#foldToggleAll'),
                randomizeAllChildProps: root.querySelector('#randomizeEverything')
            };

            //collpase/expand
            components.collapseExpandButton.addEventListener('click', collapseExpand, false);

            //folding up all segments
            components.toggleAllSegmentsView.addEventListener('click', () => {
                components.toggleAllSegmentsView.classList.toggle('inverted');
                let poolEvents = Array.from(root.querySelectorAll('single-event'));
                poolEvents.forEach((poolEvent) => {
                    dm.methods.sendEvent('foldSegments', {}, poolEvent);
                });
            })

            //randomizing everything
            components.randomizeAllChildProps.addEventListener('click', () => {
                let flowEvents = Array.from(root.querySelectorAll('single-event'));
                flowEvents.forEach((flow) => {
                    dm.methods.sendEvent('randomizeSegments', {}, flow);
                });

            })

            //hide/show
            components.hideShowButton.addEventListener('click', function() {
                components.mainContainer.classList.toggle('hide');
                //update text
                if (components.hideShowButton.innerText === "hide") {
                    components.hideShowButton.innerText = "show";
                } else {
                    components.hideShowButton.innerText = "hide";
                }
            });

            function collapseExpand(directive) {
                if (directive === "expand") {
                    components.listOfEventPool.classList.remove('collapsed');
                    components.eventSummary.classList.add('collapsed');
                } else if (directive === "collapse") {
                    components.listOfEventPool.classList.add('collapsed');
                    components.eventSummary.classList.remove('collapsed');
                } else {
                    components.listOfEventPool.classList.toggle('collapsed');
                    components.eventSummary.classList.toggle('collapsed');
                }
                //if the summary is not collapsed, build it
                if (!components.eventSummary.classList.contains('collapsed')) {
                    drawSummary();
                }

            }

            function drawSummary() {
                //if the summary is not collapsed, build it
                components.eventSummary.innerHTML = ``;
                try {
                    let data = JSON.parse(host.getAttribute('data')).events;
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
            components.addEventButton.addEventListener('click', function() {
                components.container.classList.remove('empty');
                let event = document.createElement('single-event');
                event.setAttribute('isPool', true);
                host.shadowRoot.querySelector('.eventPool ul').appendChild(event);
                collapseExpand('expand');
            });

            //receiving eventUpdate from <single-event>
            host.addEventListener('eventUpdated', function() {
                updateDataFromChildren();
            });

            //receiving eventDelete from <single-event>
            host.addEventListener('eventDeleted', function(singleEvent) {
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
                    data.push(JSON.parse(event.getAttribute('data')));
                }

                host.setAttribute('data', JSON.stringify({
                    events: data
                }));

                return data;

            }

            //loading single event
            //load a single random event
            host.addEventListener('loadSingle', loadSingleEvent, false);

            function loadSingleEvent(eventDetail) {
                let data = eventDetail.detail;

                let newPoolEvent = document.createElement('single-event');
                newPoolEvent.setAttribute('isPool', true);
                host.shadowRoot.querySelector('.eventPool ul').appendChild(newPoolEvent);
                dm.methods.sendEvent("loadEvent", data, newPoolEvent);
                components.container.classList.remove('empty');

                drawSummary();
                return true;
            }


            //loading event pool
            host.addEventListener('loadPool', loadEventPool, false);

            function loadEventPool(pool) {

                let eventPool;
                if (pool.detail) {
                    eventPool = pool.detail.events;
                    components.container.classList.remove('empty');
                } else {
                    eventPool = [];
                }


                //get rid of existing <single-event> elements unless told not to!
                let allExistingEvent = Array.from(root.querySelectorAll('single-event'));
                dm.methods.removeNodes(allExistingEvent);

                //make a <single-event> component for each item in the data
                for (const randomEvent of eventPool) {
                    let newEventInPool = document.createElement('single-event');
                    newEventInPool.setAttribute('isPool', true);
                    host.shadowRoot.querySelector('.eventPool ul').appendChild(newEventInPool);

                    //tell each <single-event> to load it's data
                    dm.methods.sendEvent("loadEvent", randomEvent, newEventInPool);
                }

                //collapse and collapse segments!
                components.toggleAllSegmentsView.click();
                components.collapseExpandButton.click();


                return true;

            }

            //end of component
        }
    }

    customElements.define('dm-event-pool', eventPool);
}