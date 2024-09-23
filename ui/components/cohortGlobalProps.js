// get the cohortGlobalProps
fetch("./components/cohortGlobalProps.html")
    .then(stream => stream.text())
    .then(text => definecohortGlobalProps(text));

// put it on the page
function definecohortGlobalProps(html) {
    class cohortGlobalProps extends HTMLElement {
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
                addPropButton: root.querySelector('#addProp'),
                globalPropsContainer: root.querySelector('.globalProps ul'),
                container: root.querySelector('#globalPropsWrapper'),
                collapseExpandButton: root.querySelector('#collapse'),
                globalPropsSummary: root.querySelector('#summary'),
                toggleAllSegmentsView: root.querySelector('#foldToggleAll'),
                randomizeAllChildProps: root.querySelector('#randomizeEverything')
            };

            //folding up ppl props
            components.toggleAllSegmentsView.addEventListener('click', () => {
                components.toggleAllSegmentsView.classList.toggle('inverted');
                let allProps = Array.from(root.querySelectorAll('single-prop'));
                allProps.forEach((prop) => {
                    dm.methods.sendEvent('foldSegments', {}, prop);
                });
            })

            //randomizing everything
            components.randomizeAllChildProps.addEventListener('click', () => {

                let globalProps = Array.from(root.querySelectorAll('single-prop'));
                globalProps.forEach((prop) => {
                    dm.methods.sendEvent('randomizeProps', {}, prop);
                });
            })

            //adding people props
            components.addPropButton.addEventListener('click', function() {
                components.container.classList.remove('empty');
                let prop = document.createElement('single-prop');
                host.shadowRoot.querySelector('.globalProps ul').appendChild(prop);
                collapseExpand("expand");
            });

            //receiving propUpdate from <single-prop>
            host.addEventListener('propUpdated', function() {
                updateDataFromChildren();
            });

            components.collapseExpandButton.addEventListener('click', collapseExpand, false);
            host.addEventListener('expandPeople', () => collapseExpand('expand'), false);
            host.addEventListener('collapsePeople', () => collapseExpand('collapse'), false);


            function collapseExpand(directive) {

                if (directive === "expand") {
                    components.globalPropsContainer.classList.remove('collapsed');
                    components.globalPropsSummary.classList.add('collapsed');
                } else if (directive === "collapse") {
                    components.globalPropsContainer.classList.add('collapsed');
                    components.globalPropsSummary.classList.remove('collapsed');

                } else {
                    components.globalPropsContainer.classList.toggle('collapsed');
                    components.globalPropsSummary.classList.toggle('collapsed');
                }

                //if the summary is not collapsed, build it
                if (!components.globalPropsSummary.classList.contains('collapsed')) {
                    drawSummary();
                }

            }

            function drawSummary() {
                components.globalPropsSummary.innerHTML = ``;
                try {
                    let data = JSON.parse(host.getAttribute('data'));
                    if (data) {
                        let propNames = data.map(prop => prop.propName);
                        propNames.forEach((propName) => {
                            let peoplePropLabel = document.createElement('SPAN');
                            peoplePropLabel.innerText = propName;
                            components.globalPropsSummary.appendChild(peoplePropLabel);
                        });
                    }
                } catch (e) {
                    console.log('something is wrong with drawing people prop summary');
                    console.log(e);
                }

            }

            //receiving eventDelete from <single-prop>
            host.addEventListener('propDeleted', function(singleProp) {
                singleProp.composedPath()[0].remove();
                let newData = updateDataFromChildren();
                //hide if no props
                if (newData.length === 0) {
                    components.container.classList.add('empty');
                }

            });

            function updateDataFromChildren() {
                let events = Array.from(host.shadowRoot.querySelectorAll('single-prop[data]'));
                let data = [];
                for (let event of events) {
                    data.push(JSON.parse(event.getAttribute('data')));
                }

                host.setAttribute('data', JSON.stringify(data));

                return data;


            }

            //validation
            host.addEventListener('validateglobalProps', validateProps, false);

            function validateProps() {
                host.removeAttribute('isValid');
                //tell each event to validate
                let allglobalProps = Array.from(root.querySelectorAll('single-prop'));

                allglobalProps.forEach((prop) => {
                    dm.methods.sendEvent('validateProp', null, prop);
                });

                //check to make sure all events are valid
                let allComponentsValid = [];

                for (let prop of allglobalProps) {
                    allComponentsValid.push(prop.getAttribute('isValid'));
                }

                //if all props are good - people props are good
                if (allComponentsValid.includes('fail')) {
                    host.setAttribute('isValid', 'fail');
                } else {
                    host.setAttribute('isValid', 'pass');
                }
            }

            //loading data
            host.addEventListener('loadPeople', loadglobalProps, false);

            function loadglobalProps(propsDetail) {

                let allProps = propsDetail.detail || [];

                if (allProps.length > 0) {
                    components.container.classList.remove('empty');
                }

                //get ride of existing <single-prop> elements
                let allExistingProps = root.querySelectorAll('single-prop');
                dm.methods.removeNodes(allExistingProps);


                for (const peopleProp of allProps) {
                    let newPeopleProp = document.createElement('single-prop');
                    host.shadowRoot.querySelector('.globalProps ul').appendChild(newPeopleProp);
                    dm.methods.sendEvent("loadProp", peopleProp, newPeopleProp);
                }

                //collapse segments
                components.toggleAllSegmentsView.click();

                //collapse it!
                components.collapseExpandButton.click();

            }

            host.addEventListener('loadSingleProp', loadSinglePeopleProp, false);

            function loadSinglePeopleProp(prop) {
                let newPeopleProp = document.createElement('single-prop');
                host.shadowRoot.querySelector('.globalProps ul').appendChild(newPeopleProp);
                dm.methods.sendEvent("loadProp", prop.detail, newPeopleProp);
                components.container.classList.remove('empty');
                drawSummary();
                return true;
            }

            //end of component
        }
    }

    customElements.define('cohort-global-props', cohortGlobalProps);
}