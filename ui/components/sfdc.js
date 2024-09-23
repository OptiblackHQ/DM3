// get the header
fetch("./components/sfdc.html")
    .then(stream => stream.text())
    .then(text => defineSFDC(text));

// put it on the page
function defineSFDC(html) {
    class sfdc extends HTMLElement {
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
                sfdcURL: root.querySelector('#sfdcOpp'),
                isGood: root.querySelector('#isGood'),
                isBad: root.querySelector('#isBad'),
                oppName: root.querySelector('#oppName'),
                idmgmt: root.querySelector('#idStatement'),
                switchUser: root.querySelector('#idChange')
            };

            function showAuth() {
                components.idmgmt.innerText = `you are ${dm.currentUser}`
            }

            setTimeout(showAuth, 1000)


            components.switchUser.addEventListener('click', ()=>{
                let newUser = window.prompt("what is your mixpanel email address?","my.name@mixpanel.com");
                dm.currentUser = newUser;
                dm.uuid = newUser;
                mixpanel.identify(newUser);
                showAuth();
            })


            components.sfdcURL.addEventListener('input', (ev) => {
                host.setAttribute('data', dm.json({ url: ev.target.value }));
            })

            components.sfdcURL.addEventListener('focusout', (ev) => {
                reset();
                components.oppName.innerText = ``
                let url = isValidURL(ev.target.value)
                //is valid URL
                if (!url) {
                    isInvalid();
                    components.oppName.innerText = `that's not a URL!`
                    return false;
                }

                let sfdcId = extractSalesforceId(ev.target.value)

                if (!sfdcId) {
                    isInvalid();
                    components.oppName.innerText = `that's not an opportunity URL!`
                    return false;
                }

                try {
                    components.oppName.innerText = ``;
                    let sfdcRes = fetch(`/sfdcValidate?id=${sfdcId}`)
                        .then(response => response.text())
                        .then((data) => {
                            if (!data.startsWith(`fail`)) {
                                isValid();
                                components.oppName.innerText = data;
                            } else {
                                isInvalid();
                                components.oppName.innerText = data;
                            }

                        });
                } catch (e) {
                    isInvalid();                    
                    components.oppName.innerText = `something is wrong...`
                    return false;
                }


                //check salesforce

            })

            function extractSalesforceId(string) {
                let id = string
                    .split('/')
                    .filter(s => s.length === 15 || s.length === 18)
                    .filter(id => id.startsWith('006'))[0]

                if (id) {
                    return id
                } else {
                    return false;
                }
            }

            function isValid() {
                //update display
                components.isGood.classList.remove('invisible');
                components.isBad.classList.add('invisible');
                components.sfdcURL.classList.add('valid');
                components.sfdcURL.classList.remove('invalid');

                //update data
                let componentData = dm.json(host.getAttribute('data'));
                componentData.isValid = true;
                host.setAttribute('data', dm.json(componentData));

            }

            function isInvalid() {
                //update display
                components.isGood.classList.add('invisible');
                components.isBad.classList.remove('invisible');
                components.sfdcURL.classList.add('invalid');
                components.sfdcURL.classList.remove('valid');

                //update data
                let componentData = dm.json(host.getAttribute('data'));
                componentData.isValid = false;
                host.setAttribute('data', dm.json(componentData));

            }

            function reset() {
                components.isGood.classList.add('invisible');
                components.isBad.classList.add('invisible');
                components.sfdcURL.classList.remove('invalid');
                components.sfdcURL.classList.remove('valid');

            }


            function isValidURL(string) {
                let url;

                try {
                    url = new URL(string);
                } catch (_) {
                    return false;
                }

                return url
            }
            //end of component
        }
    }

    customElements.define('dm-sfdc', sfdc);
}