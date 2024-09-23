// get the header
fetch("./components/simpleProps.html")
    .then(stream => stream.text())
    .then(text => defineSimpleProps(text));

// put it on the page
function defineSimpleProps(html) {
    class simpleProps extends HTMLElement {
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
                propTemplate: root.querySelector('#propTemplate'),
                addProp: root.querySelector('#addProp'),
                container: root.querySelector('#container')

            };

            components.addProp.addEventListener('click', () => {
                let clone = components.propTemplate.content.cloneNode(true);
                bindPropMethods(clone);
                components.container.appendChild(clone);

            })

            function bindPropMethods(template) {
                let deleteProp = template.querySelector('.delete');
                let propKey = template.querySelector('.propKey');
                let propValues = template.querySelector('.propValues');

                deleteProp.addEventListener('click', removeProp)
                propKey.addEventListener('input', setData)
                propKey.addEventListener('input', updatePropNameLabel);
                propValues.addEventListener('input', setData)
            }

            function removeProp(foo) {
                this.parentNode.parentNode.remove();
                setData();
            }

            function updatePropNameLabel(ev) {
                let label = ev.target.nextElementSibling.querySelector('span');
                let propName = ev.target.value;
                label.innerHTML = `for ${propName}`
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

            function setData() {
                let allPropKeys = Array.from(root.querySelectorAll(`.propKey`)).map(el => el.value.trim());
                let allPropValues = Array.from(root.querySelectorAll(`.propValues`)).map(el => el.value).map(text => splitCommaSep(text));
                let props = {};
                for (let index = 0; index < allPropKeys.length; index++) {
                    props[allPropKeys[index]] = allPropValues[index]

                }

                host.setAttribute('data', dm.json(props))
                updateLabels();

            }

            function updateLabels() {
                let props = Array.from(root.querySelectorAll('.propValues'));

                props.forEach((propsNode) => {
                    let values = propsNode.value.split(',');
                    let list = propsNode.parentElement.querySelector('.propLabels');
                    list.innerHTML = ``
                    values.forEach((propValue) => {
                        if (propValue.trim()) {
                            let label = document.createElement("li");
                            let propName = document.createTextNode(propValue);
                            label.classList.add('propLabel');
                            label.appendChild(propName);
                            list.appendChild(label);
                        }
                    })
                })
            }


        }
    }

    customElements.define('dm-simple-props', simpleProps);
}