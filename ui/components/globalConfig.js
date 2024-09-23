// get the globalConfig
fetch("./components/globalConfig.html")
    .then(stream => stream.text())
    .then(text => defineGlobalConfig(text));

// put it on the page
function defineGlobalConfig(html) {
    class globalConfig extends HTMLElement {

        constructor() {
            super();
            this.attachShadow({
                mode: 'open'
            });

        }


        connectedCallback() {
            const root = this.shadowRoot;

            const host = root.host;
            root.innerHTML = html;

            //max of today-1 for startDate datepicker
            root.querySelector('vaadin-date-picker#startDate').setAttribute('max', daysAgo(7));
            root.querySelector('vaadin-date-picker#startDate').setAttribute('value', daysAgo(90));

            //max of tomorrow for refreshPicker
            root.querySelector('vaadin-date-picker#refreshEndDate').setAttribute('min', daysAgo(-1));

            function daysAgo(days) {
                return new Date(Date.now() - (86400000 * days)).toISOString().split('T')[0];
            }

            //hide show the global config
            const hideShowButton = root.querySelector('#collapse');
            const globalConfigUserInput = root.querySelector('#globalConfigData');

            //day labels
            const deltaDaysFromStartDate = root.querySelector('#deltaFromStartDate');
            const numOfDaysToRefresh = root.querySelector('#refreshDays');



            hideShowButton.addEventListener('click', function() {
                globalConfigUserInput.classList.toggle('hide');
                //update text
                if (hideShowButton.innerText === "hide") {
                    hideShowButton.innerText = "show";
                } else {
                    hideShowButton.innerText = "hide";
                }
            });


            //required fields
            const components = {
                name: root.querySelector('#dungeonName'),
                token: root.querySelector('#token'),
                secret: root.querySelector('#secret'),
                seed: root.querySelector('#seed'),
                size: root.querySelectorAll('#sizeChoice input'),
                algo: root.querySelectorAll('#algoChoice input'),
                startDate: root.querySelector('vaadin-date-picker#startDate')                

            };

            //optional components
            const optionals = {
                serviceAcct: root.querySelector('#serviceAcct'),
                pass: root.querySelector('#servicePass'),
                refreshEndDate: root.querySelector('vaadin-date-picker#refreshEndDate'),
                autoRefresh: root.querySelector('#autoRefresh')


            };

            function getSelectedRadio(radios) {
                return [...radios].filter(function(radio) {
                    return radio.checked;
                })[0].id;
            }

            function getDungeonSettings() {
                return {
                    name: this.name.value,
                    token: this.token.value,
                    secret: this.secret.value,
                    seed: this.seed.value,
                    size: getSelectedRadio(this.size),
                    algo: getSelectedRadio(this.algo),
                    startDate: this.startDate.value,
                    serviceAcct: optionals.serviceAcct.value,
                    pass: optionals.pass.value,
                    refreshEndDate: optionals.refreshEndDate.value,
                    shouldAutoRefresh: optionals.autoRefresh.checked
                };
            }

            //binding for required
            for (const element in components) {

                if (element !== "size" && element !== "algo" && element !== "startDate") {
                    components[element].addEventListener('input', () => {
                        host.setAttribute('data', JSON.stringify(getDungeonSettings.apply(components)));
                        dm.methods.sendEvent('updatejson', {});
                    });
                } else if (element === "startDate") {
                    components[element].addEventListener('change', (ev) => {
                        deltaDaysFromStartDate.innerHTML = `(${dayjs().diff(ev.target.value, 'day')} days ago)`;
                        host.setAttribute('data', JSON.stringify(getDungeonSettings.apply(components)));
                        dm.methods.sendEvent('updatejson', {});

                    });

                } else {
                    Array.from(components[element]).forEach(function(radio) {
                        radio.addEventListener('input', () => {
                            host.setAttribute('data', JSON.stringify(getDungeonSettings.apply(components)));
                            dm.methods.sendEvent('updatejson', {});
                        });
                    });
                }

            }
            
            //binding for not required fields
            for (const optionalElement in optionals) {
                if (optionalElement === "refreshEndDate") {
                    optionals[optionalElement].addEventListener('change', (ev) => {
                        numOfDaysToRefresh.innerHTML = `(${Math.abs(dayjs().diff(ev.target.value, 'day'))+1} days from now)`;
                        host.setAttribute('data', JSON.stringify(getDungeonSettings.apply(components)));
                        dm.methods.sendEvent('updatejson', {});

                    })
                }

                optionals[optionalElement].addEventListener('input', () => {
                    host.setAttribute('data', JSON.stringify(getDungeonSettings.apply(components)));
                    dm.methods.sendEvent('updatejson', {});
                });

                optionals[optionalElement].addEventListener('change', () => {
                    host.setAttribute('data', JSON.stringify(getDungeonSettings.apply(components)));
                    dm.methods.sendEvent('updatejson', {});
                });

            }

            let images = Array.from(root.querySelectorAll('img'));

            //clicking on an image selects the nearest radio
            images.forEach((img) => {
                img.addEventListener('click', function() {
                    this.nextElementSibling.nextElementSibling.checked = true;
                });
            });


            host.addEventListener('validateConfig', function() {
                validateInputs();
            });

            function validateInputs() {
                host.removeAttribute('isValid');

                for (let element in components) {
                    let currentElement = components[element];
                    //only validate text inputs
                    if (currentElement.type === "text") {
                        //they can't be blank
                        if (currentElement.value === "") {
                            currentElement.classList.add('inValid');
                            host.setAttribute('isValid', "fail");
                        } else {
                            currentElement.classList.remove('inValid');

                        }

                    }

                }

                //if no missing fields, make it valid
                if (host.getAttribute('isValid') === null) {
                    host.setAttribute('isValid', "pass");
                }
            }

            //loading data into component
            host.addEventListener('loadConfigData', loadData);

            function loadData(configData) {
                let config = configData.detail;

                //assign values in UI
                components.name.value = config.name;
                components.token.value = config.token;
                components.secret.value = config.secret;
                components.seed.value = config.seed;

                if (config.serviceAcct) optionals.serviceAcct.value = config.serviceAcct;
                if (config.pass) optionals.pass.value = config.pass;


                components.startDate.setAttribute('value', config.startDate);
                root.querySelector(`#${config.algo}`).click();
                root.querySelector(`#${config.size}`).click();

                //fake inpute event to trigger data binding
                host.setAttribute('data', JSON.stringify(getDungeonSettings.apply(components)));
            }

            //check smol ;)
            setTimeout(() => {
                components.size[0].click();
            }, 0);

            //end of component
        }

    }

    customElements.define('dm-global-config', globalConfig);
}