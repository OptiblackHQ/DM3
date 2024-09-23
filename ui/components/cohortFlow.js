// get the cohortFlow
fetch("./components/cohortFlow.html")
    .then(stream => stream.text())
    .then(text => defineCohortFlow(text));

// put it on the page
function defineCohortFlow(html) {
    class cohortFlow extends HTMLElement {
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

        //publish changes of data attr to <single-cohort>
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
            //elements
            const root = this.shadowRoot;
            const host = root.host;
            const components = {
                flowNameLabel: root.querySelector('#inputFlowName'),
                flowLabelIsFirstTime: root.querySelector('#isFirstTime'),
                flowLabelIsLooseOrder: root.querySelector("#isLooseOrder"),
                flowEventsLabel: root.querySelector('#inputFlowEvents'),
                addEventButton: root.querySelector('#addEvent'),
                collapseFlowButton: root.querySelector('#collapseFlow'),
                duplicateFlowButton: root.querySelector('#duplicateFlow'),
                deleteFlowButton: root.querySelector('#deleteFlow'),
                flowName: root.querySelector('#flowName'),
                targetConversion: root.querySelector('#targetConversion'),
                chaosRate: root.querySelector('#chaosRate'),
                isOnboardingToggle: root.querySelector('#onboardingFlow'),
                flowSuperProps: root.querySelector('#flowSuperProps'),
                addSuperPropButton: root.querySelector('#addSuperProp'),
                flowWrapper: root.querySelector('#flowWrapper'),
                toolTipEvents: root.querySelector('#tipEvents'),
                toolTipProps: root.querySelector('#tipProps'),
                optionsWrapper: root.querySelector('#optionsWrapper'),
                flowsDropDown: root.querySelector('#duplicateDropDown'),
                collapseExpandSuperProps: root.querySelector('#collapseExpandSuperProps'),
                superPropsWrapper: root.querySelector('.flowSuperPropsWrapper'),
                superPropsSummary: root.querySelector('#superPropSummary'),
                toggleAllSegmentsView: root.querySelector('#foldToggleAll'),
                toggleAllSegmentsSuper: root.querySelector('#foldToggleAllSuper'),
                randomizeAllChildProps: root.querySelector('#randomizeEverything'),
                randomizeAllSuperProps: root.querySelector('#randomizeEverythingSuper'),
                looseOrder: root.querySelector('#looseOrder'),
                looseAndFirstWarning: root.querySelector('#looseAndFirstWarning'),
                looseStepsSections: root.querySelector('#looseStepsOption'),
                looseStepsValue: root.querySelector('#looseStepsSelector'),
                journeyTimeValue: root.querySelector('#journeyTimeValue')
            };

            //receiving eventUpdate from <single-event>
            host.addEventListener('eventUpdated', function() {
                updateDataFromChildren();
                components.toolTipEvents.classList.remove('hide');
            });

            //receiving eventDelete from <single-event>
            host.addEventListener('eventDeleted', function(singleEvent) {
                singleEvent.composedPath()[0].remove();
                updateDataFromChildren();
            });

            //receiving propDelete from super props
            host.addEventListener('propDeleted', function(singleProp) {
                singleProp.composedPath()[0].remove();
                updateDataFromChildren();

            });

            //listen for changes on any superProps
            host.addEventListener('propUpdated', function() {
                updateDataFromChildren();
                components.toolTipProps.classList.remove('hide');
            });

            //folding up all segments
            components.toggleAllSegmentsView.addEventListener('click', () => {
                components.toggleAllSegmentsView.classList.toggle('inverted');
                let flowEvents = Array.from(root.querySelectorAll('single-event'));
                flowEvents.forEach((flow) => {
                    dm.methods.sendEvent('foldSegments', {}, flow);
                });
            })

            //folding up super props
            components.toggleAllSegmentsSuper.addEventListener('click', () => {
                components.toggleAllSegmentsSuper.classList.toggle('inverted');
                let superProps = Array.from(root.querySelectorAll('single-prop'));
                superProps.forEach((prop) => {
                    dm.methods.sendEvent('foldSegments', {}, prop);
                });
            })

            //randomizing everything
            components.randomizeAllChildProps.addEventListener('click', () => {
                let flowEvents = Array.from(root.querySelectorAll('single-event'));
                flowEvents.forEach((flow) => {
                    dm.methods.sendEvent('randomizeSegments', {}, flow);
                });

            })

            components.randomizeAllSuperProps.addEventListener('click', () => {
                randomSuperProps();
            })

            function randomSuperProps() {
                let flowSuperProps = Array.from(root.querySelectorAll('single-prop'));
                flowSuperProps.forEach((prop) => {
                    dm.methods.sendEvent('randomizeProps', {}, prop);
                });
            }

            //show loose steps selector if loose steps enables
            components.looseOrder.addEventListener('change', () => {
                if (components.looseOrder.checked) {
                    components.looseStepsSections.classList.remove('hide')
                } else {
                    components.looseStepsSections.classList.add('hide')
                }
            })

            //get children data
            function updateDataFromChildren() {
                let events = Array.from(host.shadowRoot.querySelectorAll('single-event[data]'));
                let data = [];
                for (let event of events) {
                    let eventData = JSON.parse(event.getAttribute('data'));
                    //plug in frequency data for repeated events
                    eventData.meta = {};
                    eventData.meta.frequency = event.shadowRoot.querySelector('#eventVolume').value;
                    data.push(eventData);
                }
                let oldData = host.getAttribute('data');
                if (oldData !== null) {
                    let newData = JSON.parse(oldData);
                    newData.events = data;
                    //note: super props may not exit
                    host.setAttribute('data', JSON.stringify({
                        "meta": getFlowSettings.apply(components),
                        "events": data,
                        "superProps": getSuperProps()
                    }));
                } else {
                    host.setAttribute('data', JSON.stringify({
                        "meta": getFlowSettings.apply(components),
                        "events": [],
                        "superProps": getSuperProps()
                    }));
                }

                //update the collapsed label
                try {
                    let eventsLabel = data.map((event) => {
                        if (Number(event.meta.frequency) > 1) {
                            return `${event.eventName} (${event.meta.frequency}x)`
                        } else {
                            return event.eventName
                        }

                    }).join(' → ').trim();
                    components.flowEventsLabel.innerText = eventsLabel;
                } catch (e) {

                }

                //show warning for loose + first time journeys
                if (components.isOnboardingToggle.checked && components.looseOrder.checked) {
                    components.looseAndFirstWarning.style.display = "block";
                } else {
                    components.looseAndFirstWarning.style.display = "none";
                }



            }

            function getSuperProps() {
                let data = [];
                let allSuperProps = Array.from(components.flowSuperProps.querySelectorAll('single-prop'));

                if (allSuperProps.length > 0) {
                    for (let superProp of allSuperProps) {
                        let propData = JSON.parse(superProp.getAttribute('data'));
                        data.push(propData);
                    }
                } else {
                    data = [];
                }
                //get rid of any null values
                let superPropsForFlow = data.filter(superProp => superProp);

                //update the label summary
                try {
                    let superPropsLabel = superPropsForFlow.map(prop => prop.propName).join(' | ').trim();
                    components.superPropsSummary.innerText = superPropsLabel;
                } catch (e) {

                }
                return superPropsForFlow;
            }

            //adding events to flow
            components.addEventButton.addEventListener('click', function() {
                let event = document.createElement('single-event');
                host.shadowRoot.querySelector('.flowEvents ul').appendChild(event);
            });

            //adding super props to flow
            components.addSuperPropButton.addEventListener('click', function() {
                let prop = document.createElement('single-prop');
                host.shadowRoot.querySelector('.flowSuperProps ul').appendChild(prop);
                components.superPropsWrapper.classList.remove('collapsed');
            });

            //deleting a flow
            components.deleteFlowButton.addEventListener('click', function() {
                dm.methods.sendEvent('flowDelete', {}, host);
                //host.remove();
            });

            //duplicating a flow
            components.duplicateFlowButton.addEventListener('click', function(click) {
                //clear the current dropdown and show it
                components.flowsDropDown.innerHTML = ``;
                components.flowsDropDown.classList.toggle("show");
                try {

                    //copy journey to THIS cohort
                    let duplicateThisCohortJourney = document.createElement('a');
                    duplicateThisCohortJourney.innerHTML = `copy <span class="dupeLabel">${components.flowNameLabel.innerHTML}</span> within <span class="cohortLabel">THIS</span> cohort`;
                    duplicateThisCohortJourney.addEventListener('click', () => {
                        //duplicate node and data
                        let duplicatedFlow = host.cloneNode(true);
                        let duplicatedFlowData = JSON.parse(duplicatedFlow.getAttribute('data'));
                        duplicatedFlowData.meta.flowName += ' copy';


                        //add duplicate flow to parent
                        host.parentElement.appendChild(duplicatedFlow);
                        dm.methods.sendEvent('loadFlow', duplicatedFlowData, duplicatedFlow);

                        //collapse original; expand copy
                        root.querySelector('#flowWrapper').classList.add('collapsed');
                        duplicatedFlow.shadowRoot.querySelector('#flowWrapper').classList.remove('collapsed');

                        //close menu
                        components.flowsDropDown.classList.toggle("show");

                    });

                    components.flowsDropDown.appendChild(duplicateThisCohortJourney);
                } catch (e) {
                    console.log('failed to duplicate flow within cohort');
                    console.log(e);
                }

                try {

                    //send this flow to another cohort
                    let currentCohort = click.composedPath().filter(node => node.nodeName === 'single-cohort'.toUpperCase())[0];
                    let allCohorts = Array.from(document.querySelector('dm-cohorts').shadowRoot.querySelectorAll('single-cohort'))
                        .filter(flow => flow !== currentCohort);


                    allCohorts.forEach(function(cohort) {
                        let sendToCohort = document.createElement('a');
                        let flowData = JSON.parse(host.getAttribute('data'));
                        let cohortData = JSON.parse(cohort.getAttribute('data'));
                        sendToCohort.innerHTML = `copy <span class="dupeLabel">${components.flowNameLabel.innerText}</span> within <span class="cohortLabel">${cohortData.meta.cohortName}</span> cohort`;
                        sendToCohort.addEventListener('click', function(clickEvent) {
                            clickEvent.preventDefault();
                            let flowDataCurrent = JSON.parse(host.getAttribute('data'));
                            dm.methods.sendEvent('loadSingleFlow', flowDataCurrent, cohort);
                            components.flowsDropDown.classList.toggle("show");
                        });

                        components.flowsDropDown.appendChild(sendToCohort);
                    });


                } catch (e) {
                    console.log(`failed to build flow options menu`);
                    console.log(e);
                }

            });

            //close options modal when user clicks elsewhere
            window.addEventListener('click', function(event) {
                if (!event.composedPath().includes(components.optionsWrapper)) {
                    if (components.flowsDropDown.classList.contains('show')) {
                        components.flowsDropDown.classList.remove('show');
                    }
                }
            });

            //collapse / expand
            components.collapseFlowButton.addEventListener('click', function() {
                components.flowWrapper.classList.toggle('collapsed');
                // components.addEventButton.classList.toggle('hide');

                //ugh, weird bug where the label for loose steps gets out of sync with the view
                if (!components.flowWrapper.classList.contains('collapsed')) {
                    if (components.looseOrder.checked) {
                        components.looseStepsSections.classList.remove('hide')
                    }
                } else {
                    components.looseStepsSections.classList.add('hide')
                }
            });

            components.collapseExpandSuperProps.addEventListener('click', function() {
                components.superPropsWrapper.classList.toggle('collapsed');
            });

            //expand from parent
            host.addEventListener('expandFlow', function() {
                components.flowWrapper.classList.remove('collapsed');
                components.superPropsWrapper.classList.remove('collapsed');

            });

            //expand from parent
            host.addEventListener('collapseFlow', function() {
                components.flowWrapper.classList.add('collapsed');
                components.superPropsWrapper.classList.add('collapsed');
            });


            function getFlowSettings() {
                return {
                    targetConversion: this.targetConversion.value,
                    chaosRate: this.chaosRate.value,
                    isFirstTime: this.isOnboardingToggle.checked,
                    flowName: this.flowName.value,
                    looseOrder: this.looseOrder.checked,
                    looseStepsValue: this.looseStepsValue.value,
                    averageJourneyTime: this.journeyTimeValue.value
                };
            }

            //binding flow changes to data attr
            for (const element in components) {
                try {
                    //listen for data changes
                    components[element].addEventListener('input', () => {
                        updateDataFromChildren();
                        //update the UI if it's the flowName
                        if (element === "flowName") {
                            components.flowNameLabel.innerText = components[element].value.toUpperCase();
                        }
                        let currentFlowData = JSON.parse(host.getAttribute('data'));
                        //add a firstTime label to first time flows                        
                        currentFlowData.meta.isFirstTime ? components.flowLabelIsFirstTime.classList.remove('hide') : components.flowLabelIsFirstTime.classList.add('hide');
                        //add a loose order label for loose order flows
                        currentFlowData.meta.looseOrder ? components.flowLabelIsLooseOrder.classList.remove('hide') : components.flowLabelIsLooseOrder.classList.add('hide');

                        //update slider labels
                        updateLabels(components[element]);
                    });

                    //update labels on init
                    updateLabels(components[element]);
                } catch (e) {
                    console.log('error with: ' + element);
                    console.log(e)
                }

            }

            //updating labels
            function updateLabels(rangeElement) {
                if (rangeElement.id === "looseStepsSelector") {
                    let labelMap = {
                        1: `first step anchored`,
                        2: `middle step anchored`,
                        3: `last step anchored`,
                        4: `first & last anchored`,
                        5: `no steps anchored`
                    }
                    let valueLabel = rangeElement.nextElementSibling;
                    let currentValue = labelMap[Number(rangeElement['value'])];
                    valueLabel.innerText = currentValue;
                } else if (rangeElement.id === "journeyTimeValue") {
                    let labelMap = {
                        1: `2 min`,
                        2: `5 min`,
                        3: `10 min`,
                        4: `20 min`,
                        5: `30 min`,
                        6: `1 hour`,
                        7: `2 hours`,
                        8: `4 hours`,
                        9: `6 hours`,
                        10: `8 hours`,
                        11: `12 hours`,
                        12: `1 day`,
                        13: `2 days`,
                        14: `5 days`,
                        15: `7 days`,
                        16: `10 days`,
                        17: `14 days`,
                        18: `20 days`,
                        19: `25 days`,
                        20: `30 days`
                    }
                    let valueLabel = rangeElement.nextElementSibling;
                    let currentValue = labelMap[Number(rangeElement['value'])];
                    valueLabel.innerText = currentValue;
                } else if (rangeElement.getAttribute('type') === 'range') {
                    let valueLabel = rangeElement.nextElementSibling;
                    let currentValue = rangeElement.value;
                    valueLabel.innerText = `${currentValue}%`;
                }
            }

            host.addEventListener('validateFlow', validateInputs, false);

            function validateInputs() {
                host.removeAttribute('isValid');

                //tell each event to validate
                let allEventsInFlow = Array.from(root.querySelectorAll('single-event'));

                allEventsInFlow.forEach((event) => {
                    dm.methods.sendEvent('validateEvent', null, event);
                });

                let allSuperPropsInFlow = Array.from(root.querySelectorAll('single-prop'));
                allSuperPropsInFlow.forEach((prop) => {
                    dm.methods.sendEvent('validateProp', null, prop);
                });

                //check to make sure all events are valid
                let allComponentsValid = [];

                for (let event of allEventsInFlow) {
                    allComponentsValid.push(event.getAttribute('isValid'));
                }

                for (let event of allSuperPropsInFlow) {
                    allComponentsValid.push(event.getAttribute('isValid'));
                }

                //if everything is good - the flow is good
                if (allComponentsValid.includes('fail')) {
                    host.setAttribute('isValid', 'fail');
                } else {
                    host.setAttribute('isValid', 'pass');
                }

            }


            //loading data
            host.addEventListener('loadFlow', loadFlowData, false);

            function loadFlowData(flowDetail) {
                let flowData = flowDetail.detail;

                //remove all single events + props
                let existingEvents = Array.from(root.querySelectorAll('single-event'));
                let existingProps = Array.from(root.querySelectorAll('single-prop'));
                dm.methods.removeNodes(existingEvents);
                dm.methods.removeNodes(existingProps);


                //explicitly set meta components
                try {
                    components.flowName.value = flowData.meta.flowName;
                    components.targetConversion.value = flowData.meta.targetConversion;
                    components.chaosRate.value = flowData.meta.chaosRate;
                    components.isOnboardingToggle.checked = flowData.meta.isFirstTime;
                    components.looseOrder.checked = flowData.meta.looseOrder;
                    components.journeyTimeValue.value = flowData.meta.averageJourneyTime;
                    if (flowData.meta.looseOrder) {
                        components.looseStepsValue.value = flowData.meta.looseStepsValue;
                        updateLabels(components.looseStepsValue);
                        // components.looseStepsSections.classList.remove('hide');
                    }
                } catch (e) {
                    console.log(`error loading flow:\n ${e}`)
                }

                //update labels
                updateLabels(components.targetConversion);
                updateLabels(components.chaosRate);
                updateLabels(components.journeyTimeValue);
                // updateLabels(components.looseStepsSelector);


                //create an event for each item in flow
                let eventsDiv = root.querySelector('.flowEvents ul');
                for (const event of flowData.events) {
                    let newEvent = document.createElement('single-event');
                    eventsDiv.appendChild(newEvent);
                    dm.methods.sendEvent('loadEvent', event, newEvent);
                }


                //create super props
                let superPropsDiv = components.flowSuperProps.querySelector('ul');
                for (const prop of flowData.superProps) {
                    let newProp = document.createElement('single-prop');
                    superPropsDiv.appendChild(newProp);
                    dm.methods.sendEvent('loadProp', prop, newProp);
                }


                //fire input event on flowName
                dm.methods.sendInput(components.flowName);

                //collapse all segments within flow
                components.toggleAllSegmentsView.click();
                components.toggleAllSegmentsSuper.click();

                //collapse the flow
                components.collapseFlowButton.click();


            }

            host.addEventListener('loadSingleEvent', loadSingleEvent, false);

            function loadSingleEvent(eventData) {
                let eventsDiv = root.querySelector('.flowEvents ul');
                let newEvent = document.createElement('single-event');
                newEvent.setAttribute('data', JSON.stringify(eventData.detail));
                eventsDiv.appendChild(newEvent);
                dm.methods.sendEvent('loadEvent', eventData.detail, newEvent);
            }

            //end of component

        }
    }

    customElements.define('cohort-flow', cohortFlow);
}