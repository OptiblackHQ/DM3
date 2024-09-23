// get the header
fetch("./components/header-lite.html")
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
                modal: root.querySelector('#toolsModal'),
                modalContent: root.querySelector('.modalContent'),
                closeButton: root.querySelector('.close'),
                cutButtons: Array.from(root.querySelectorAll('.modalContent span.cut')),                
                helpVideo: root.querySelector('#helpVideo'),
                addMoreProps: root.querySelector('#addMoreProps'),
                propTemplateLists: root.querySelector('#stuff'),
                advancedMode: root.querySelector('#advanced')

            };

            components.advancedMode.addEventListener('click', ()=>{
                window.location = window.location.origin;
            })
           
            components.dice.addEventListener('click', (el) => {
                el.currentTarget.remove();
            });

            components.logo.addEventListener('click', (el) => {
                components.dice.remove();
            });

            components.helpVideo.addEventListener('click', () => {
                mixpanel.track('help video');
                window.open("https://youtu.be/xqshTE2ZAvI", '_blank');
            })

            // tools modal
            components.toolsButton.onclick = function (e) {
                e.preventDefault();
                components.modal.style.display = "block";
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

            
        }
    }

    customElements.define('dm-header-lite', header);
}