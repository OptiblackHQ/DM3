// cohorts module
fetch("./components/cohorts.html")
    .then(stream => stream.text())
    .then(text => defineCohorts(text));

// put it on the page
function defineCohorts(html) {
    class cohorts extends HTMLElement {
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

            // components
            const components = {
                newButton: root.querySelector('button#newCohort'),
                clearButton: root.querySelector('button#clearCohorts'),
                cohortContainer: root.querySelector('#cohortContainer'),
                expandAllButton: root.querySelector('button#expandAll'),
                collapseAllButton: root.querySelector('button#collapseAll')
            };
            

            //adding cohorts
            components.newButton.addEventListener('click', () => {

                let newNode = document.createElement('single-cohort');
                newNode.setAttribute('createdfrombutton', true);                
                components.cohortContainer.appendChild(newNode);
                


            });

            //removing cohorts
            components.clearButton.addEventListener('click', () => {
                components.cohortContainer.innerHTML = ``;
                let newNode = document.createElement('single-cohort');
                components.cohortContainer.appendChild(newNode);
            });

            //expanding everything
            components.collapseAllButton.addEventListener('click', () => {
                let allCohorts = Array.from(root.querySelectorAll('single-cohort'));

                allCohorts.forEach((cohort) => {
                    dm.methods.sendEvent('expand', {}, cohort);
                });
            });

            //collapsing everything
            components.expandAllButton.addEventListener('click', () => {
                let allCohorts = Array.from(root.querySelectorAll('single-cohort'));

                allCohorts.forEach((cohort) => {
                    dm.methods.sendEvent('collapse', {}, cohort);
                });
            });

            host.addEventListener('loadCohortData', handleLoadedCohorts, false);

            function handleLoadedCohorts(data) {
                let cohorts = data.detail;

                //clear all existing cohorts
                components.cohortContainer.innerHTML = ``;

                //make a new cohort for each cohort in loaded data
                for (let cohort of cohorts) {
                    let newCohort = document.createElement('single-cohort');
                    components.cohortContainer.appendChild(newCohort);

                    //fire an event on each cohort and pass it the data
                    dm.methods.sendEvent("loadSingleCohort", cohort, newCohort);
                }

            }

        }
    }

    customElements.define('dm-cohorts', cohorts);
}