// get the header
fetch("./components/header.html")
    .then(stream => stream.text())
    .then(text => defineHeader(text));

// put it on the page
function defineHeader(html) {
    class header extends HTMLElement {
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
                dice: root.querySelector('#dice'),
                logo: root.querySelector('#title'),
                toolsButton: root.querySelector('#tools'),
                bigger: root.querySelector('#bigger'),
                smaller: root.querySelector('#smaller'),
                modal: root.querySelector('#toolsModal'),
                modalContent: root.querySelector('.modalContent'),
                closeButton: root.querySelector('.close'),
                cutButtons: Array.from(root.querySelectorAll('.modalContent span.cut')),
                listOfUserDefinedProps: root.querySelector('#userEnteredProps'),
                helpVideo: root.querySelector('#helpVideo'),
                addMoreProps: root.querySelector('#addMoreProps'),
                propTemplateLists: root.querySelector('#stuff'),
                simpleMode: root.querySelector('#simple')

            };

            components.simpleMode.addEventListener('click', ()=>{
                window.location = `${window.location.origin}/lite`;
            })

            let pageZoom = document.body.style.zoom === "" ? 1 : document.body.style.zoom;

            components.dice.addEventListener('click', (el) => {
                el.currentTarget.remove();
            });

            components.logo.addEventListener('click', (el) => {
                components.dice.remove();
            });

            components.helpVideo.addEventListener('click', () => {
                mixpanel.track('help video');
                window.open("https://youtu.be/7e-oXDKYxVQ", '_blank');
            })


            components.bigger.addEventListener('click', (e) => {
                e.preventDefault();
                pageZoom += 0.1;
                document.body.style.zoom = pageZoom;
                localStorage.setItem('zoom', pageZoom);
            });

            components.smaller.addEventListener('click', (e) => {
                e.preventDefault();
                pageZoom -= 0.1;
                document.body.style.zoom = pageZoom;
                localStorage.setItem('zoom', pageZoom);
            });


            // tools modal
            components.toolsButton.onclick = function (e) {
                e.preventDefault();
                components.modal.style.display = "block";
                generateUserDefinedProps();
                mixpanel.track('tools')
            };

            function getTemplateProps() {
                fetch('https://docs.google.com/spreadsheets/d/e/2PACX-1vTJXA3Q__DcNv1oi5HpXCACenLgk3CM_o1y3O3knY9wqMwm8-VmgORi9_XofxS6sNyZyT1HZwL-Nh3A/pub?gid=0&single=true&output=csv')
                    .then(res => res.text())
                    .then((data) => {
                        let parsedData = data.split('\n').map(row => row.replace(/,/, '~').split('~'));                        
                        parsedData.forEach(function (propTemplate) {

                            let template = `<li>${propTemplate[0]}: <input type="text"
                            placeholder=${propTemplate[1]}
                            disabled /><span class="cut">✂️</span><span class="copyText hide">copied!</span>
                    </li>`
                            let propNode = document.createElement('div');                            
                            propNode.innerHTML = template;                            
                            components.propTemplateLists.appendChild(propNode.firstElementChild, components.propTemplateLists.firstElementChild)
                        })
                        
                        Array.from(components.propTemplateLists.querySelectorAll('span.cut')).forEach(cutButton => attachCutListener(cutButton));
                    })
            }

            getTemplateProps();

            components.addMoreProps.addEventListener('click', () => {
                mixpanel.track('add more props');
                window.open("https://docs.google.com/spreadsheets/d/1V5Pu2XrQfjDZjNlx6AJqz-sn962S0ATwL3JrK5yxXyg/edit?usp=sharing", "_blank");
            })


            window.addEventListener('click', function (event) {
                if (!event.composedPath().includes(components.modalContent) && event.composedPath()[0] !== components.toolsButton) {
                    components.modal.style.display = "none";
                }
            });

            //cut buttons
            components.cutButtons.forEach((cutButton) => {
              attachCutListener(cutButton);
            });

            function attachCutListener(cutButton) {
                cutButton.addEventListener('click', (clickEvent) => {
                    let inputBox = clickEvent.target.previousElementSibling;
                    let clipboardText = inputBox.placeholder;
                    inputBox.removeAttribute('disabled');
                    inputBox.value = clipboardText;
                    inputBox.select();
                    document.execCommand("copy");
                    inputBox.setAttribute('disabled', true);
                    let copyMessage = clickEvent.target.nextElementSibling;
                    copyMessage.classList.remove('hide');
                    //in .5 secs, remove the hidden message
                    setTimeout(function () {
                        copyMessage.classList.add('hide');
                    }, 500);

                });
            }

            //user-defined props
            function generateUserDefinedProps() {
                //clear anything thats in there

                components.listOfUserDefinedProps.innerHTML = "";
                const spec = dm.methods.getDungeonSpec() || {};

                if (spec.hasOwnProperty('cohorts')) {

                    let foundProps = iterate(spec.cohorts);


                    if (foundProps) {

                        const allEventProps = foundProps.filter(prop => prop.dataType === 'string' || prop.dataType === 'list')
                            .map(function (prop) {
                                return {
                                    name: prop.propName,
                                    values: prop.values.map(val => val.value).join(", ")
                                };
                            })
                            ///quick deduplication
                            //https://stackoverflow.com/a/58437069/4808195
                            .filter((v, i, a) => a.findIndex(t => (JSON.stringify(t) === JSON.stringify(v))) === i);


                        let htmlString = ``;
                        allEventProps.forEach(function (eventProp) {
                            const htmlTemplate = `<li>${eventProp.name}: <input type="text" placeholder="${eventProp.values}" disabled />
                    <span class="cut">✂️</span><span class="copyText hide">copied!</span></li>`

                            htmlString += htmlTemplate;
                        });

                        components.listOfUserDefinedProps.innerHTML = htmlString;

                        //TO DO bind cut buttons
                        let userDefinedSegmentCutButtons = Array.from(components.listOfUserDefinedProps.querySelectorAll('.modalContent span.cut'));
                        userDefinedSegmentCutButtons.forEach((cutButton) => {
                            cutButton.addEventListener('click', (clickEvent) => {
                                let inputBox = clickEvent.target.previousElementSibling;
                                let clipboardText = inputBox.placeholder;
                                inputBox.removeAttribute('disabled');
                                inputBox.value = clipboardText;
                                inputBox.select();
                                document.execCommand("copy");
                                inputBox.setAttribute('disabled', true);
                                let copyMessage = clickEvent.target.nextElementSibling;
                                copyMessage.classList.remove('hide');
                                //in .5 secs, remove the hidden message
                                setTimeout(function () {
                                    copyMessage.classList.add('hide');
                                }, 500);

                            });
                        });
                    } else {
                        components.listOfUserDefinedProps.innerHTML = `<li>add some props to your dungeon; they should show up here!</li>`;
                    }
                } else {
                    components.listOfUserDefinedProps.innerHTML = `<li>add some props to your dungeon; they should show up here!</li>`;
                }
            }

            //iteration utility
            //https://stackoverflow.com/a/35342775/4808195
            function iterate(obj) {
                const foundProps = [];
                var walked = [];
                var stack = [{
                    obj: obj,
                    stack: ''
                }];
                while (stack.length > 0) {
                    var item = stack.pop();
                    var obj = item.obj;
                    for (var property in obj) {
                        if (obj.hasOwnProperty(property)) {
                            if (typeof obj[property] == "object") {
                                var alreadyFound = false;
                                for (var i = 0; i < walked.length; i++) {
                                    if (walked[i] === obj[property]) {
                                        alreadyFound = true;
                                        break;
                                    }
                                }
                                if (!alreadyFound) {
                                    if (property === "properties" || property === "superProps")
                                        foundProps.push(obj[property]);
                                    walked.push(obj[property]);
                                    stack.push({
                                        obj: obj[property],
                                        stack: item.stack + '.' + property
                                    });
                                }
                            } else {
                                //console.log(item.stack + '.' + property + "=" + obj[property]);
                            }
                        }
                    }
                }
                return foundProps.flat();
            }

            //end of component
            mixpanel.register({mode: `advanced`})
        }
    }

    customElements.define('dm-header', header);
}