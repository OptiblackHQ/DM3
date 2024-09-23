// get the header
fetch("./components/simpleEvents.html")
    .then(stream => stream.text())
    .then(text => defineSimpleEvents(text));

// put it on the page
function defineSimpleEvents(html) {
    class simpleEvents extends HTMLElement {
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
                isGood: root.querySelector('#isGood'),
                isBad: root.querySelector('#isBad'),
                firstTimeFlow: root.querySelector('#firstTimeFlow'),
                firstTimeLabels: root.querySelector('#firstTimeLabels'),
                randomEvents: root.querySelector('#randomEvents'),
                randomLabels: root.querySelector('#randomEventLabels'),


            };

            let appNameLabels = root.querySelectorAll('.appName')

            //binding
            for (let key in components) {
                components[key].addEventListener('input', () => {
                    components[key].classList.remove('valid');
                    components[key].classList.remove('invalid');
                    setData();
                })

                components[key].addEventListener('focusout', () => {
                    checkValid();
                })

            }
            //listen for app name changes
            host.addEventListener('updateName', (ev) => {
                let labels = Array.from(appNameLabels)
                if (ev.detail !== ``) {
                    labels.forEach((label) => {
                        label.classList.add('custom');
                        label.innerText = `${ev.detail}?`;
                    })
                } else {

                    labels.forEach((label) => {
                        label.classList.remove('custom');
                        label.innerText = `the app?`;
                    })

                }
            })

            function setData() {
                let firstTimeEvents = splitCommaSep(components.firstTimeFlow.value)
                let randomEvents = splitCommaSep(components.randomEvents.value)
                let eventsData = {
                    firstTime: firstTimeEvents,
                    random: randomEvents
                };

                host.setAttribute('data', dm.json(eventsData));
                updateLabels(firstTimeEvents, randomEvents)
            }

            function splitCommaSep(str) {
                let split;
                try {
                    split = str.split(',').map(text => text.trim()).filter(a => a);
                } catch (error) {
                    split = []
                }

                return split;


            }

            function updateLabels(firstTimeEvents, randomEvents) {
                components.firstTimeLabels.innerHTML = ``;
                loopFirstLabels: for (const [index, event] of firstTimeEvents.entries()) {
                    if (event === ``) continue loopFirstLabels;
                    let label = document.createElement("li");
                    let eventName = document.createTextNode(event);
                    label.appendChild(eventName);
                    label.classList.add('eventLabel')
                    components.firstTimeLabels.appendChild(label);

                    //only add arrows between events
                    if (index < firstTimeEvents.length - 1) {
                        let arrow = document.createElement("li");
                        let arrowSymbol = document.createTextNode("➡️");
                        arrow.appendChild(arrowSymbol);
                        components.firstTimeLabels.appendChild(arrow);
                    }
                }

                components.randomLabels.innerHTML = ``;
                loopRandomLabels: for (const event of randomEvents) {
                    if (event === ``) continue loopRandomLabels;
                    let label = document.createElement("li");
                    let eventName = document.createTextNode(event);
                    label.classList.add('eventLabel')
                    label.appendChild(eventName);
                    components.randomLabels.appendChild(label);
                }

            }


            //validation
            function checkValid() {
                let firstTimeEvents = splitCommaSep(components.firstTimeFlow.value) || [];
                let randomEvents = splitCommaSep(components.randomEvents.value) || [];

                if (firstTimeEvents.length <= 0) {
                    isInvalid();
                    components.firstTimeFlow.classList.remove('valid');
                    components.firstTimeFlow.classList.add('invalid');
                } else {

                    components.firstTimeFlow.classList.remove('invalid');
                    components.firstTimeFlow.classList.add('valid');
                }

                if (randomEvents.length <= 0) {
                    isInvalid();
                    components.randomEvents.classList.remove('valid');
                    components.randomEvents.classList.add('invalid');

                } else {
                    components.randomEvents.classList.remove('invalid');
                    components.randomEvents.classList.add('valid')
                }

                if (randomEvents.length > 0 && firstTimeEvents.length > 0) {
                    isValid();
                }


            }

            function isValid() {
                //update display
                components.isGood.classList.remove('invisible');
                components.isBad.classList.add('invisible');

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
                let componentData = dm.json(host.getAttribute('data'));
                componentData.isValid = false;
                host.setAttribute('data', dm.json(componentData));

            }
        }
    }

    customElements.define('dm-simple-events', simpleEvents);
}