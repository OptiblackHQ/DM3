// get the loader
fetch("./components/loader.html")
    .then(stream => stream.text())
    .then(text => defineLoader(text));

// put it on the page
function defineLoader(html) {
    class loader extends HTMLElement {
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

            let colors = ["#463DBB", "#322E6F", "#DF7800", "#B96607", "#6C4316", "#E34F2F", "#BC452D", "#6D3228", "#219464", "#217D57", "#204E3E", "#FF7557", "#80E1D9", "#F8BC3B", "#B2596E", "#72BEF4", "#FFB27A", "#0D7EA0", "#3BA974", "#FEBBB2", "#CA80DC", "#5BB7AF", "#98DCF2", "#51C7E4", "#06B1D7", "#0793D1", "#0876CC", "#0759C7", "#093BC1", "#FFE98A", "#FFDE49", "#FFD209", "#F7BA0D", "#EEA313", "#E68B19", "#DD731C"]

            function getRandomInt(min, max) {
                min = Math.ceil(min);
                max = Math.floor(max);
                return Math.floor(Math.random() * (max - min + 1)) + min;
            };

            function getRandomItem(list) {
                return list[Math.floor((Math.random() * list.length))];
            }

            const dice = root.querySelector('.dice-loader')
            const dots = Array.from(dice.children);

            let index = 0;

            function increment() {
                //index += 1
                index = getRandomInt(2, 7);
                if (index === 7) {
                    index = 1;
                }
                let randomColor = getRandomItem(colors);
                dots.forEach((dot) => {
                    dot.style.backgroundColor = randomColor
                })
                dice.classList.value = `dice-loader dice-loader--${index}`
            }

            setInterval(increment, 400)




            //end of component
        }
    }

    customElements.define('dm-loader', loader);
}