// get the nav
fetch("./components/nav.html")
    .then(stream => stream.text())
    .then(text => defineNav(text));

// put it on the page
function defineNav(html) {
    class nav extends HTMLElement {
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

            const components = {
                saveButton: root.querySelector('#navSave'),
                saveAndRunButton: root.querySelector('#navRun'),
                loadButton: root.querySelector('#navLoad'),
                hiddenFileLoader: root.querySelector('#json_upload'),
                templatesNav: root.querySelector('#navTemplates'),
                templatesContainer: root.querySelector('.dropdown-content'),
                templatesItems: Array.from(root.querySelectorAll('.dungeonTemplate')),
                refreshButton: root.querySelector('#refresh'),
                hiddenRefreshLoader: root.querySelector('#dungeon_refresh'),
                outlineButton: root.querySelector('#navOutline'),
                modal: root.querySelector('#outlineModal'),
                modalContent: root.querySelector('.modalContent'),
                outlineText: root.querySelector('#outlineText'),
                saveOutline: root.querySelector('#saveOutline')
            };

            //outline modal
            components.outlineButton.onclick = function (e) {
                e.preventDefault();
                try {
                    const spec = dm.methods.getDungeonSpec();
                    const textOutline = dm.methods.makeOutline(spec, false);
                    components.outlineText.value = textOutline;
                    mixpanel.track('view outline', spec);
                } catch (e) {

                }
                components.modal.style.display = "block";
            };

            components.saveOutline.onclick = function () {
                const spec = dm.methods.getDungeonSpec();
                const textOutline = dm.methods.makeOutline(spec, true);
            };

            window.addEventListener('click', function (event) {
                if (!event.composedPath().includes(components.modalContent) && event.composedPath()[0] !== components.outlineButton) {
                    components.modal.style.display = "none";
                }
            });

            //append templates to dropdown
            function sortByKey(array, key) {
                return array.sort(function (a, b) {
                    var x = a[key];
                    var y = b[key];
                    return ((x < y) ? -1 : ((x > y) ? 1 : 0));
                });
            }
            fetch('/dungeonTemplates').then(res => res.text()).then(data => JSON.parse(data)).then((templates) => {
                const sortedTemplates = sortByKey(templates).reverse();
                sortedTemplates.forEach((template) => {
                    let templateName = template.name.split('-')[1].split('.')[0];
                    let anchorString = `<a href="#" class="dungeonTemplate" id="${templateName}">${templateName}</a>`;
                    let wrapper = document.createElement('div');
                    wrapper.innerHTML = anchorString;
                    let templateNode = wrapper.firstChild;
                    templateNode.addEventListener('click', async () => {
                        mixpanel.track('load template', {
                            template: template.name.split('.')[0]
                        });
                        let response = await fetch(`./dungeonTemplates/${template.name}`);
                        let data = await response.json().then(data => loadTemplate(data));

                    })

                    components.templatesContainer.insertBefore(templateNode, components.templatesContainer.firstElementChild);


                })
            })


            function loadTemplate(spec) {
                //first check to see if ppl have put in a token/secret/service acct;

                const {
                    token,
                    secret,
                    serviceAcct,
                    pass
                } = dm.methods.getDungeonSpec().config;
                //if so, plug them in
                if (token) spec.config.token = token;
                if (secret) spec.config.secret = secret;
                if (serviceAcct) spec.config.serviceAcct = serviceAcct;
                if (pass) spec.config.pass = pass;
                dm.methods.setDungeonSpec(spec.config, spec.cohorts, spec.eventPool);
                mixpanel.track('template loaded');
            }



            //user clicks template dropdown
            components.templatesNav.addEventListener('click', function (e) {
                e.preventDefault();
                components.templatesContainer.classList.toggle('show');
                //clicking anything that isn't the templates shoud close the nav
                document.addEventListener('click', function (click) {
                    if (!click.composedPath().includes(components.templatesNav)) {
                        components.templatesContainer.classList.remove('show');
                    }
                });
            });

            //user clicks a template
            components.templatesItems.forEach(function (template) {
                template.addEventListener('click', function (clickEvent) {
                    //hide dropdown
                    components.templatesContainer.classList.remove('show');                    
                });
            });




            //user clicks save
            components.saveButton.addEventListener('click', function (e) {
                e.preventDefault();
                let saveEvent = new CustomEvent("save", {
                    bubbles: true,
                    composed: true
                });

                this.dispatchEvent(saveEvent);
            });


            //user clicks save + run
            components.saveAndRunButton.addEventListener('click', function () {
                let saveRunEvent = new Event("saveAndRun", {
                    bubbles: true,
                    composed: true

                });


                this.dispatchEvent(saveRunEvent);
            });

            //dungeon refresh
            components.refreshButton.addEventListener('click', function () {
                components.hiddenRefreshLoader.click();
            });

            components.hiddenRefreshLoader.addEventListener('change', handleDungeonRefresh, false);

            function handleDungeonRefresh() {
                const file = this.files[0];
                const fileReader = new FileReader();
                fileReader.addEventListener("load", function (event) {

                    const parsedData = JSON.parse(fileReader.result);

                    //move the start date; 
                    parsedData.config.startDate = dayjs(parsedData.config.endDate).subtract('5', 'day').format('YYYY-MM-DD');

                    //remove all first-time flows
                    parsedData.cohorts.forEach(function (cohort) {
                        cohort.eventFlows = cohort.eventFlows.filter(flow => !flow.meta.isFirstTime);
                    });

                    //remove service account info
                    parsedData.config.serviceAcct = "";
                    parsedData.config.pass = "";

                    //load in the interface
                    let loadEvent = new CustomEvent("load", {
                        bubbles: true,
                        composed: true,
                        detail: parsedData
                    });

                    host.dispatchEvent(loadEvent);

                    //click run!
                    components.saveAndRunButton.click();
                    mixpanel.track('refresh', parsedData);
                });

                fileReader.readAsText(file);

            }


            //user clicks load
            components.loadButton.addEventListener('click', function () {
                components.hiddenFileLoader.click();

            });

            //handle file loading
            components.hiddenFileLoader.addEventListener('change', handleUploadJson, false);

            function handleUploadJson(tweakSeed = true) {
                const file = this.files[0];
                const fileReader = new FileReader();
                fileReader.addEventListener("load", function (event) {

                    const parsedData = JSON.parse(fileReader.result);

                    //tweak the seed
                    if (tweakSeed) {
                        parsedData.config.seed += ` ${dm.methods.makeId(5)}`;
                    }

                    let loadEvent = new CustomEvent("load", {
                        bubbles: true,
                        composed: true,
                        detail: parsedData
                    });

                    host.dispatchEvent(loadEvent);
                });

                fileReader.readAsText(file);

            }

        }
    }

    customElements.define('dm-nav', nav);
}