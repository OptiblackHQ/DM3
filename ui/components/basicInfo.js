// get the header
fetch("./components/basicInfo.html")
    .then(stream => stream.text())
    .then(text => defineBaic(text));

// put it on the page
function defineBaic(html) {
    class basicInfo extends HTMLElement {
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
                appName: root.querySelector('#appName'),
                isWeb: root.querySelector('#web'),
                isIos: root.querySelector('#ios'),
                isAndroid: root.querySelector('#android'),
                includeProfiles: root.querySelector('#includeProfiles'),
                profilesLabel: root.querySelector('#profilesLabel'),
                useCase: root.querySelector('#useCase'),
                pointer: root.querySelector('#pointer'),
                isGood: root.querySelector('#isGood'),
                isBad: root.querySelector('#isBad'),
                thumbsup: root.querySelector('#thumbsup')
            };

            //bind listeners
            for (let key in components) {
                components[key].addEventListener('input', () => {
                    setSettings();
                    components.appName.classList.remove('valid');
                    components.appName.classList.remove('invalid');
                })

                components[key].addEventListener('focusout', () => {
                    checkValid();
                })

            }

            //typing app name should change simpleEvents
            components.appName.addEventListener('input', (ev)=>{
                let appName = ev.target.value;                
                dm.methods.sendEvent('updateName', appName, document.querySelector('dm-simple-events'));
            })

            //dropdowns can use input to check for validation
            components.useCase.addEventListener('input', () => { checkValid() })

            //switch label on profiles
            components.includeProfiles.addEventListener('input', (ev) => {
                if (ev.target.checked) {
                    components.profilesLabel.innerText = `known users`
                }

                else {
                    components.profilesLabel.innerText = `anon users`
                }
            })

            

            //getter and setter in one
            function setSettings() {
                let settingsData = {};
                for (let key in components) {
                    if (components[key].type === `checkbox`) {
                        settingsData[key] = components[key].checked
                    } else {
                        settingsData[key] = components[key].value

                    }

                }

                host.setAttribute('data', dm.json(settingsData));
            }

            //validation
            function checkValid() {
                let data = dm.json(host.getAttribute('data')) || {};
                if (!data.appName) {                    
                    isInvalid();
                    components.appName.classList.remove('valid');
                    components.appName.classList.add('invalid');
                    return;
                }

                components.appName.classList.remove('invalid');
                components.appName.classList.add('valid');

                if (data.useCase === `none`) {
                    isInvalid();
                    components.pointer.classList.remove('invisible');
                    components.thumbsup.classList.add('invisible');
                    
                    return;
                }

                components.pointer.classList.add('invisible');
                components.thumbsup.classList.remove('invisible');

                isValid();
                return;


            }

            function isValid() {
                //update display
                components.isGood.classList.remove('invisible');
                components.isBad.classList.add('invisible');
                components.pointer.classList.add('invisible');
                components.appName.classList.add('valid');
                components.appName.classList.remove('invalid');

                //update data
                let componentData = dm.json(host.getAttribute('data'));
                componentData.isValid = true;
                host.setAttribute('data', dm.json(componentData));

            }

            function isInvalid() {
                //update display
                components.isGood.classList.add('invisible');
                components.isBad.classList.remove('invisible');


                //update data
                try {
                let componentData = dm.json(host.getAttribute('data'));
                componentData.isValid = false;
                host.setAttribute('data', dm.json(componentData));
                }
                catch (e) {}

            }

        }
    }

    customElements.define('dm-basic-info', basicInfo);
}