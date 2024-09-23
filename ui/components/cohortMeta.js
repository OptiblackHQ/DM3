// get the cohortMeta
fetch("./components/cohortMeta.html")
    .then(stream => stream.text())
    .then(text => defineCohortMeta(text));

// put it on the page
function defineCohortMeta(html) {
    class cohortMeta extends HTMLElement {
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
            //console.log('single cohort loaded')
            const root = this.shadowRoot;
            const host = root.host;

            const components = {
                cohortName: root.querySelector('#cohortName'),
                percentPopulation: root.querySelector('#percentPopulation'),
                chanceToBeSeen: root.querySelector('#seenChance'),
                chanceToChurn: root.querySelector('#churnChance'),
                chaosRate: root.querySelector('#chaosRate'),
                isAnon: root.querySelector('#boolAnon'),
                isPowerCohort: root.querySelector('#boolPowerCohort'),
                hasDefaultEventProps: root.querySelector('#boolDefaultEventProps'),
                hasDefaultUserProps: root.querySelector('#boolDefaultUserProps'),
                hasCampaigns: root.querySelector('#boolCampaigns'),
                isWeb: root.querySelector('#boolWeb'),
                isiOS: root.querySelector('#booliOS'),
                isAndroid: root.querySelector('#boolAndroid'),
                randomizeOptions: root.querySelector('#randomizeMeta'),
				cohortBorn : root.querySelector('#cohortBorn'),
				bornLabel : root.querySelector('#deltaFromStartDate')

            };

			function daysAgo(days) {
                return new Date(Date.now() - (86400000 * days)).toISOString().split('T')[0];
            }

			components.cohortBorn.setAttribute('max', daysAgo(7));

			//update born date
			components.cohortBorn.addEventListener('change', ()=>{
				setMetaValues()
			})

            //allow hiding and showing of metadata
            const hideShowButton = root.querySelector('#toggleMeta');
            const metaSettings = root.querySelector('#outerWrapper')
            hideShowButton.addEventListener('click', ()=>{
                metaSettings.classList.toggle('hide');
                //update text
                if (hideShowButton.innerText === "hide") {
                    hideShowButton.innerText = "show";
                } else {
                    hideShowButton.innerText = "hide";
                }
            })

            //update cohort label with Name
            components.cohortName.addEventListener('input', updateCohortName);

            function updateCohortName(name) {
                let updatedName = name.target.value;
                let event = new CustomEvent("cohortNameUpdated", {
                    bubbles: true,
                    composed: true,
                    detail: {
                        data: updatedName,
                    }
                });

                this.dispatchEvent(event);
            }

            //binding all updates to host; updating labels
            for (let element in components) {                
                //setup binding for changes
                components[element].addEventListener('input', function() {
                    setMetaValues();
                    updateLabels(this);
                });
                
                //hack to make sure labels update on init
                try {
                setTimeout(()=>{ updateLabels(components[element])}, 200);
                }
                catch (e){

                }

            }

            function updateLabels(rangeElement) {
                if (rangeElement.getAttribute('type') === 'range') {
                    let valueLabel = rangeElement.nextElementSibling;

                    if (rangeElement.id === 'percentPopulation') {
                        let dungeonSize = dm.methods.getDungeonSpec().config.size;
                        let maxCohortSize;
                        switch (dungeonSize) {
                            case "small":
                                maxCohortSize = 1000;
                                break;
                            case "medium":
                                maxCohortSize = 5000;
                                break;
                            case "large":
                                maxCohortSize = 10000;
                                break;
                            case "huge":
                                maxCohortSize = 25000;
                                break;
                        }

                        let currentPercent = Number(rangeElement.value);
                        valueLabel.innerText = numberWithCommas(Math.round(0.01 * currentPercent * maxCohortSize));
                    } else {
                        valueLabel.innerText = rangeElement.value;
                    }
                }
            }

            //set 'data' attribute on <cohort-meta>
            function setMetaValues() {
                host.setAttribute('data', JSON.stringify(getMetaValues()));
            }

            //get current values for 'data' attribute
            function getMetaValues() {
                return {
                    "percentPopulation": components.percentPopulation.value,
                    "chaosRate": components.chaosRate.value,
                    "chanceToChurnEveryDay": components.chanceToChurn.value,
                    "chanceToBeSeenEveryDay": components.chanceToBeSeen.value,
                    "cohortName": components.cohortName.value,
					"firstUserDate" : components.cohortBorn.value,
                    "switches": {
                        "hasCampaigns": components.hasCampaigns.checked,
                        "isWeb": components.isWeb.checked,
                        "isiOS": components.isiOS.checked,
                        "isAndroid": components.isAndroid.checked,
                        "hasDefaultEventProps": components.hasDefaultEventProps.checked,
                        "hasDefaultPeopleProps": components.hasDefaultUserProps.checked,
                        "isAnon": components.isAnon.checked,
                        "isPowerCohort": components.isPowerCohort.checked
                    }
                };

            }

            //randomize button
            components.randomizeOptions.addEventListener('click', randomizeCohortMeta, false);
            //also randomize on new cohort
            
            function randomizeCohortMeta() {
                
                for (let element in components) {
                    //randomize sliders
                    if (components[element].type === "range") {
                        let randomValue = dm.methods.getRandomInt(1, 100);
                        components[element].setAttribute('value', randomValue);
                        components[element].value = randomValue;
                        //update label
                        updateLabels(components[element]);

                    }
                   
                }

                //send the values
                setMetaValues();


            }

            //validation
            host.addEventListener('validateMeta', validateInputs, false);

            function validateInputs() {
                host.removeAttribute('isValid');
                let cohortName = components.cohortName;
                //all cohorts must have a name
                if (cohortName.value === "") {
                    cohortName.classList.add('inValid');
                    host.setAttribute('isValid', "fail");
                } else {
                    cohortName.classList.remove('inValid');
                }

                //if no missing fields, make it valid
                if (host.getAttribute('isValid') === null) {
                    host.setAttribute('isValid', "pass");
                }
            }

            //loading data
            host.addEventListener('loadMeta', loadMetaData, false);

            function loadMetaData(metaDetail) {
                let metaData = metaDetail.detail;


                //set component values
                components.cohortName.value = metaData.cohortName;
                components.percentPopulation.value = metaData.percentPopulation;
                components.chanceToBeSeen.value = metaData.chanceToBeSeenEveryDay;
                components.chanceToChurn.value = metaData.chanceToChurnEveryDay;
                components.chaosRate.value = metaData.chaosRate;


                components.isAnon.checked = metaData.switches.isAnon;
                components.isWeb.checked = metaData.switches.isWeb;
                components.isiOS.checked = metaData.switches.isiOS;
                components.isAndroid.checked = metaData.switches.isAndroid;
                components.hasDefaultEventProps.checked = metaData.switches.hasDefaultEventProps;
                components.hasDefaultUserProps.checked = metaData.switches.hasDefaultPeopleProps;
                components.isPowerCohort.checked = metaData.switches.isPowerCohort;
				
				components.cohortBorn.setAttribute('value',  metaData.firstUserDate);

                //fire an input event to render data
                const psuedoInput = new Event('input', {
                    bubbles: true,
                    cancelable: true,
                });
                components.cohortName.dispatchEvent(psuedoInput);

                return true;

            }

            function numberWithCommas(x) {
                return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
            }
            
            //click the randomizer to seed data
            setTimeout(()=>{
                components.isAnon.click();
                components.isAnon.click();
                try {
                    let createdFromButton = this.parentElement.parentNode.getRootNode().host.getAttribute('createdfrombutton');
                    if (createdFromButton) {
                        randomizeCohortMeta();
                    }                    
                }
                catch (e) {
                    console.log(`error when randomizing new cohort: ${e}`);
                }
            }, 100);

            //end of component


        }
    }

    customElements.define('cohort-meta', cohortMeta);
}