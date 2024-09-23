// get the header
fetch("./components/messages.html")
    .then(stream => stream.text())
    .then(text => defineMessages(text));

// put it on the page
function defineMessages(html) {
    class messages extends HTMLElement {
        constructor() {
            super();            
            var shadow = this.attachShadow({ mode: 'open'});
            shadow.innerHTML = html;            
            
        }

        connectedCallback() {        	
        }
    }

    customElements.define('dm-messages', messages);
}