// get the singleCohort
fetch("./components/singleCohort.html")
    .then(stream => stream.text())
    .then(text => defineSingleCohort(text));

// put it on the page
function defineSingleCohort(html) {
    class singleCohort extends HTMLElement {
        constructor() {
            super();
            var shadow = this.attachShadow({
                mode: 'open'
            });
            shadow.innerHTML = html;

        }

        connectedCallback() {
            const root = this.shadowRoot;
            const host = root.host;
            //elements
            const components = {
                duplicateButton: root.querySelector('#duplicateCohort'),
                deleteButton: root.querySelector('#deleteCohort'),
                collapseButton: root.querySelector('#collapseCohort'),
                addFlowButton: root.querySelector('#addFlow'),
                cohortContaner: root.querySelector('#container'),
                cohortLabel: root.querySelector('#userEnteredCohortName'),
                addGroupButton: root.querySelector('#addGroup'),
                expandAllFlowsButton: root.querySelector('button#expandAllFlows'),
                collapseAllFlowsButton: root.querySelector('button#collapseAllFlows')
            };


            //deleting the cohort
            components.deleteButton.addEventListener('click', function() {
                host.remove();
            });

            //duplicating the cohort
            components.duplicateButton.addEventListener('click', function() {
                //duplicate node and data
                let duplicatedCohort = host.cloneNode(true);
                let duplicatedCohortData = JSON.parse(duplicatedCohort.getAttribute('data'));
                duplicatedCohortData.meta.cohortName += ' copy';

                //add cloned cohort to parent
                host.parentElement.appendChild(duplicatedCohort);
                dm.methods.sendEvent('loadSingleCohort', duplicatedCohortData, duplicatedCohort);

                //collapse original, expand copy
                root.querySelector('#container').classList.add('collapsed');
                duplicatedCohort.shadowRoot.querySelector('#container').classList.remove('collapsed');
            });



            //adding a new flow
            components.addFlowButton.addEventListener('click', function() {
                let flow = document.createElement('cohort-flow');
                root.querySelector('#allFlows ul').appendChild(flow);
            });

            //adding a new group
            components.addGroupButton.addEventListener('click', function() {
                let group = document.createElement('cohort-group');
                root.querySelector('#allGroups ul').appendChild(group);
            });

            //collpase/expand
            components.collapseButton.addEventListener('click', function() {
                components.cohortContaner.classList.toggle('collapsed');
            });

            //expand collapse flows
            components.expandAllFlowsButton.addEventListener('click', function() {
                let allFlows = root.querySelectorAll('cohort-flow');
                allFlows.forEach((flow) => {
                    dm.methods.sendEvent('expandFlow', null, flow);
                });
            });

            components.collapseAllFlowsButton.addEventListener('click', function() {
                let allFlows = root.querySelectorAll('cohort-flow');
                allFlows.forEach((flow) => {
                    dm.methods.sendEvent('collapseFlow', null, flow);
                });
            });

            //expand from parent
            host.addEventListener('expand', function() {
                components.cohortContaner.classList.remove('collapsed');
                let allFlows = root.querySelectorAll('cohort-flow');
                allFlows.forEach((flow) => {
                    dm.methods.sendEvent('expandFlow', null, flow);
                });

                let cohortRandom = root.querySelector('cohort-random');
                dm.methods.sendEvent('expandRandom', null, cohortRandom);

                let cohortPeopleProps = root.querySelector('cohort-people');
                dm.methods.sendEvent('expandPeople', null, cohortPeopleProps);

                let cohortGlobalProps = root.querySelector('cohort-global-props');
                dm.methods.sendEvent('expandPeople', null, cohortGlobalProps);
            });

            //collapse from parent
            host.addEventListener('collapse', function() {
                components.cohortContaner.classList.add('collapsed');
                let allFlows = root.querySelectorAll('cohort-flow');
                allFlows.forEach((flow) => {
                    dm.methods.sendEvent('collapseFlow', null, flow);
                });

                let cohortRandom = root.querySelector('cohort-random');
                dm.methods.sendEvent('collapseRandom', null, cohortRandom);

                let cohortPeopleProps = root.querySelector('cohort-people');
                dm.methods.sendEvent('collapsePeople', null, cohortPeopleProps);

                let cohortGlobalProps = root.querySelector('cohort-global-props');
                dm.methods.sendEvent('collapsePeople', null, cohortGlobalProps);
            });



            //update cohort name
            host.addEventListener('cohortNameUpdated', function(event) {
                components.cohortLabel.innerText = event.detail.data;
            });

            //listen for changes to all child components
            host.addEventListener('cohortChange', function() {
                let currentSpec = getCohortSpec();
                setCohortSpec(currentSpec);
            });

            //listen for flows to be removed
            host.addEventListener('flowDelete', function(flow) {
                flow.composedPath()[0].remove();
                let currentSpec = getCohortSpec();
                setCohortSpec(currentSpec);
            });

            //listen for groups to be removed
            host.addEventListener('groupDelete', function(group) {
                group.composedPath()[0].remove();
                let currentSpec = getCohortSpec();
                setCohortSpec(currentSpec);
            });


            //get data attr for <single-cohort>
            function getCohortSpec() {

                //each cohort has one of these root components
                let cohortMeta = root.querySelector("cohort-meta");
                let cohortRandom = root.querySelector("cohort-random");
                let cohortPeopleProps = root.querySelector("cohort-people");
                let cohortGlobalProps = root.querySelector("cohort-global-props");

                //use an empty element if there are no flows or groups
                let emptyElement = document.createElement(null);

                //each cohort has multiple of these root components
                let allCohortFlows = root.querySelectorAll("cohort-flow");
                let allCohortGroups = root.querySelectorAll("cohort-group");
                let cohortFlows = allCohortFlows.length !== 0 ? Array.from(allCohortFlows) : emptyElement;
                let cohortGroups = allCohortGroups.length !== 0 ? Array.from(allCohortGroups) : emptyElement;


                let spec = {
                    meta: parseAttrs(cohortMeta),
                    randomEvents: parseAttrs(cohortRandom),
                    peopleProps: parseAttrs(cohortPeopleProps),
                    eventFlows: parseAttrs(cohortFlows),
                    groups: parseAttrs(cohortGroups),
                    globalProps: parseAttrs(cohortGlobalProps)
                };

                //remove "empty" values from spec
                for (let key in spec) {
                    if (spec[key] === "empty") {
                        delete spec[key];
                    }
                }

                return spec;
            }

            function parseAttrs(node) {

                //poorman's array checker
                if (node.length >= 1) {
                    let data = [];
                    for (let element of node) {
                        data.push(JSON.parse(element.getAttribute('data')));

                    }
                    //deal with empty components
                    if (data[0] === null) {
                        return "empty";
                    } else {
                        return data;
                    }



                } else {
                    let data = JSON.parse(node.getAttribute('data'));
                    //deal with empty components
                    if (data === null) {
                        return "empty";
                    } else {
                        return data;
                    }
                }

            }

            //set data attr for <single-cohort>
            function setCohortSpec(data) {
                host.setAttribute('data', JSON.stringify(data));
                dm.methods.sendEvent('updatejson', {});
            }

            host.addEventListener('validateCohort', validateInputs, false);

            function validateInputs() {
                host.removeAttribute('isValid');

                //cohorts have multiple flows an groups
                let allFlows = Array.from(root.querySelectorAll('cohort-flow[data]'));
                let allGroups = Array.from(root.querySelectorAll('cohort-group[data]'));

                //cohorts have single meta, random, and people, and global
                let meta = root.querySelector('cohort-meta');
                let randomEvents = root.querySelector('cohort-random');
                let peopleProps = root.querySelector('cohort-people');
                let globalProps = root.querySelector('cohort-global-props');

                let flowValidate = new CustomEvent("validateFlow", {
                    bubbles: true,
                    composed: true
                });

                let groupValidate = new CustomEvent("validateGroup", {
                    bubbles: true,
                    composed: true
                });

                let metaValidate = new CustomEvent("validateMeta", {
                    bubbles: true,
                    composed: true
                });


                let randomEventsValidate = new CustomEvent("validateRandomEvents", {
                    bubbles: true,
                    composed: true
                });

                let peoplePropsValidate = new CustomEvent("validatePeopleProps", {
                    bubbles: true,
                    composed: true
                });

                let globalPropsValidate = new CustomEvent("validatePeopleProps", {
                    bubbles: true,
                    composed: true
                });


                let allComponentsValid = [];

                for (let flow of allFlows) {
                    flow.dispatchEvent(flowValidate);
                    allComponentsValid.push(flow.getAttribute('isValid'));
                }

                for (let group of allGroups) {
                    group.dispatchEvent(groupValidate);
                    allComponentsValid.push(group.getAttribute('isValid'));
                }

                meta.dispatchEvent(metaValidate);
                allComponentsValid.push(meta.getAttribute('isValid'));

                randomEvents.dispatchEvent(randomEventsValidate);
                allComponentsValid.push(randomEvents.getAttribute('isValid'));

                peopleProps.dispatchEvent(peoplePropsValidate);
                allComponentsValid.push(peopleProps.getAttribute('isValid'));

                globalProps.dispatchEvent(peoplePropsValidate);
                allComponentsValid.push(peopleProps.getAttribute('isValid'));

                //ensure a cohort has at lease one random event or a flow

                let singleCohortData = JSON.parse(host.getAttribute('data'));
                let numOfRandomEvents;
                let numOfFlows;
                try {
                    numOfRandomEvents = singleCohortData.randomEvents.events.length;
                } catch (e) {
                    numOfRandomEvents = 0
                }
                try {
                    numOfFlows = singleCohortData.eventFlows.length
                } catch (e) {
                    numOfFlows = 0
                }

                if (numOfRandomEvents === 0 && numOfFlows === 0) {
                    allComponentsValid.push(`fail`);
                }


                //if any component is invalid, the whole thing is invalid
                if (allComponentsValid.includes('fail')) {
                    host.setAttribute('isValid', "fail");
                } else {
                    host.setAttribute('isValid', "pass");
                }

            }


            //loading data
            host.addEventListener('loadSingleCohort', loadCohortData, false);

            function loadCohortData(cohortDetail) {
                const cohortData = cohortDetail.detail;

                //pass each child component data to render
                dm.methods.sendEvent('loadMeta', cohortData.meta, root.querySelector('cohort-meta'));
                dm.methods.sendEvent('loadPeople', cohortData.peopleProps, root.querySelector('cohort-people'));
                dm.methods.sendEvent('loadPeople', cohortData.globalProps, root.querySelector('cohort-global-props'));
                dm.methods.sendEvent('loadRandom', cohortData.randomEvents, root.querySelector('cohort-random'));

                //remove all existing 'flows' and 'groups'
                const allExistingFlows = Array.from(root.querySelectorAll('cohort-flow'));
                const allExistingGroups = Array.from(root.querySelectorAll('cohort-group'));
                dm.methods.removeNodes(allExistingFlows);
                dm.methods.removeNodes(allExistingGroups);

                //parent divs
                const flowsDiv = root.querySelector('#allFlows ul');
                const groupsDiv = root.querySelector('#allGroups ul');

                //then create a 'flow' and 'group' for each item in the data                
                if (cohortData.eventFlows) {
                    for (const flow of cohortData.eventFlows) {
                        let newFlow = document.createElement('cohort-flow');
                        flowsDiv.appendChild(newFlow);
                        dm.methods.sendEvent("loadFlow", flow, newFlow);
                    }
                }


                if (cohortData.groups) {
                    for (const group of cohortData.groups) {
                        let newGroup = document.createElement('cohort-group');
                        groupsDiv.appendChild(newGroup);
                        dm.methods.sendEvent("loadGroup", group, newGroup);
                    }

                }

                //collapse the cohort!
                components.collapseButton.click();
            }

            //loading a single flow
            host.addEventListener('loadSingleFlow', loadSingleFlow, false);

            function loadSingleFlow(flowData) {
                const flowsDiv = root.querySelector('#allFlows ul');
                let newFlow = document.createElement('cohort-flow');
                flowsDiv.appendChild(newFlow);
                dm.methods.sendEvent("loadFlow", flowData.detail, newFlow);
            }


            //end of component

        }
    }

    customElements.define('single-cohort', singleCohort);
}