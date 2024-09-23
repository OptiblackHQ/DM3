// get the singleCohort
fetch("./components/cohortGroup.html")
    .then(stream => stream.text())
    .then(text => defineCohortGroup(text));

// put it on the page
function defineCohortGroup(html) {
    class cohortGroup extends HTMLElement {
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
            const root = this.shadowRoot;
            const host = root.host;
            //elements
            const components = {
                addGroupPropButton: root.querySelector('#addGroupProp'),
                deleteGroupButton: root.querySelector('#deleteGroup'),
                groupKey: root.querySelector('#groupKey'),
                groupEntityName: root.querySelector('#groupName'),
                groupProfile$Name: root.querySelector('#groupNameValue'),
                cardinality: root.querySelector('#groupCardinality'),
                addDefaultGroupProps: root.querySelector('#groupHelpfulProps'),
                toggleAllSegmentsView: root.querySelector('#foldToggleAll'),
                randomizeAllChildProps: root.querySelector('#randomizeEverything')
            };

            //folding up group props
            components.toggleAllSegmentsView.addEventListener('click', () => {
                components.toggleAllSegmentsView.classList.toggle('inverted');
                let allProps = Array.from(root.querySelectorAll('single-prop'));
                allProps.forEach((prop) => {
                    dm.methods.sendEvent('foldSegments', {}, prop);
                });
            })

            //randomizing everything
            components.randomizeAllChildProps.addEventListener('click', () => {

                let groupProps = Array.from(root.querySelectorAll('single-prop'));
                groupProps.forEach((prop) => {
                    dm.methods.sendEvent('randomizeProps', {}, prop);
                });
            })

            //adding props to group profile
            components.addGroupPropButton.addEventListener('click', function () {
                let prop = document.createElement('single-prop');
                host.shadowRoot.querySelector('.groupProps ul').appendChild(prop);
            });

            //deleting the group
            components.deleteGroupButton.addEventListener('click', function () {
                //host.remove();
                dm.methods.sendEvent('groupDelete', {}, host);
            });

            //get group meta settings
            function getGroupSettings() {
                return {
                    "groupKey": components.groupKey.value,
                    "groupEntityName": components.groupEntityName.value,
                    "group$NameSelection": components.groupProfile$Name.value,
                    "addDefaultGroupProps": components.addDefaultGroupProps.checked,
                    "groupValueType": "number",
                    "groupValues": {
                        "min": 1,
                        "max": components.cardinality.value,
                        "allowDecimals": false
                    }
                };
            }

            //receiving propUpdate from <single-prop>
            host.addEventListener('propUpdated', function () {
                updateDataFromChildren();
            });

            //receiving propDelete from <single-prop>
            host.addEventListener('propDeleted', function (singleProp) {
                singleProp.composedPath()[0].remove();
                updateDataFromChildren();
            });

            //listening for changes to group settings
            for (const element in components) {
                components[element].addEventListener('input', function (e) {
                    updateDataFromChildren();
                    if (components[element] === components.cardinality) {
                        //update label
                        e.target.nextElementSibling.innerText = `${e.target.value} ${components.groupEntityName.value !== "" ? components.groupEntityName.value + "(s)" : ""}`;
                    }

                });
            }

            //update <cohort-group> data attr
            function updateDataFromChildren() {
                let events = Array.from(host.shadowRoot.querySelectorAll('single-prop[data]'));
                let data = [];
                for (let event of events) {
                    data.push(JSON.parse(event.getAttribute('data')));
                }

                let allGroupStuff = getGroupSettings();
                allGroupStuff.groupProfileProps = data;

                host.setAttribute('data', JSON.stringify(allGroupStuff));

            }

            host.addEventListener('validateGroup', validateInputs, false);

            function validateInputs() {
                host.removeAttribute('isValid');

                //every group must have a group key
                if (components.groupKey.value === "") {
                    host.setAttribute('isValid', 'fail');
                    components.groupKey.classList.add('invalid');
                } else {
                    components.groupKey.classList.remove('invalid');
                }

                //every group must have a name!
                if (components.groupEntityName.value === "") {
                    host.setAttribute('isValid', 'fail');
                    components.groupEntityName.classList.add('invalid');
                } else {
                    components.groupEntityName.classList.remove('invalid');
                }


                //validate each group prop
                let allGroupProps = Array.from(root.querySelectorAll('single-prop'));

                allGroupProps.forEach((prop) => {
                    dm.methods.sendEvent('validateProp', null, prop);
                });

                //check to make sure all props are valid
                let allComponentsValid = [];

                for (let prop of allGroupProps) {
                    allComponentsValid.push(prop.getAttribute('isValid'));
                }

                let currentGroupValid = host.getAttribute('isValid');

                //if everything is good - whole group is good
                if (allComponentsValid.includes('fail') || "fail".includes(currentGroupValid)) {
                    host.setAttribute('isValid', 'fail');
                } else {
                    host.setAttribute('isValid', 'pass');
                }
            }

            host.addEventListener('loadGroup', loadGroupData, false);

            function loadGroupData(groupDetail) {
                let groupData = groupDetail.detail;
                let existingProps = Array.from(root.querySelectorAll('single-prop'));
                dm.methods.removeNodes(existingProps);

                //set meta components
                components.groupKey.value = groupData.groupKey;
                components.groupEntityName.value = groupData.groupEntityName;
                components.groupProfile$Name.value = groupData.group$NameSelection;
                components.cardinality.value = groupData.groupValues.max;
                components.addDefaultGroupProps.checked = groupData.addDefaultGroupProps;

                //create single-props
                let groupPropsDiv = root.querySelector('.groupProps ul');
                for (const groupProp of groupData.groupProfileProps) {
                    let newProp = document.createElement('single-prop');
                    groupPropsDiv.appendChild(newProp);
                    dm.methods.sendEvent('loadProp', groupProp, newProp);
                }

                //collapse stuff
                components.toggleAllSegmentsView.click();
                

                //fire a fake input event on group name
                dm.methods.sendInput(components.groupKey);
            }

            //end of component

        }


    }

    customElements.define('cohort-group', cohortGroup);
}