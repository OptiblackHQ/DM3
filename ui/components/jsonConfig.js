fetch("./components/jsonConfig.html")
    .then(stream => stream.text())
    .then(text => defineJsonConfig(text));

// put it on the page
function defineJsonConfig(html) {
    class jsonConfig extends HTMLElement {
        constructor() {
            super();
            var shadow = this.attachShadow({
                mode: 'open'
            });
            shadow.innerHTML = html;

        }

        // static get observedAttributes() {
        //     return ['data'];
        // }

        // //publish changes of data attr to <single-cohort>
        // attributeChangedCallback(name, oldValue, newValue) {

        // }

        connectedCallback() {
            const root = this.shadowRoot;
            const host = root.host;
            //elements
            const components = {
                updateUIButton: root.querySelector('#applyConfig'),
                textarea: root.querySelector('#json'),
                container: root.querySelector('#configWrapper'),
                hideShowButton: root.querySelector('#hideShow'),
                error: root.querySelector('#error')
            };


            components.hideShowButton.addEventListener('click', function() {
                components.container.classList.toggle('hide');
                //update text
                if (components.hideShowButton.innerText === "hide") {
                    components.hideShowButton.innerText = "show";
                } else {
                    components.hideShowButton.innerText = "hide";
                }
            });


            //reciving json from other components
            host.addEventListener('updatejson', handleUpdateJson, false);

            function handleUpdateJson() {
                components.textarea.classList.remove('bad');
                let data = dm.methods.getDungeonSpec();
                components.textarea.value = JSON.stringify(data, null, 2);

            }

            //re-load the interface with new data
            components.updateUIButton.addEventListener('click', function() {
                let suppliedData = components.textarea.value;            
                //validate the data              
                try {                    
                    components.error.classList.add('hide');
                    components.textarea.classList.remove('bad');
                    let parsedData = JSON.parse(suppliedData);
                    dm.methods.sendEvent('load', parsedData, document);

                }

                catch (e) {
                    components.textarea.classList.add('bad');
                    components.error.classList.remove('hide');                    
                }


                //tell DM to load it
            });
            //end of component
        }
    }

    customElements.define('json-config', jsonConfig);
}