let letsgoButton = document.querySelector(`#letsgo`)

//all custom nodes
let simpleDmNodes = Array.from(document.querySelectorAll('*'))
    .filter(node => node.nodeName.toLowerCase().startsWith('dm-'));

const observer = new MutationObserver(checkAllValid);

//listen for changes
for (let node of simpleDmNodes) {
    observer.observe(node, { attributes: true })
}

function checkAllValid(mutationsList, observer) {
    try {
        let validNodesWithData = Array.from(document.querySelectorAll(`*[data]`))
            .filter((node) => {
                return JSON.parse(node.getAttribute('data')).isValid
            })

        let requiredValidTags = [`dm-basic-info`, `dm-simple-events`]; //add dm-sfdc
        let currentValidTags = validNodesWithData.map(node => node.tagName.toLowerCase());


        if (isSubset(currentValidTags, requiredValidTags)) {
            letsgoButton.classList.remove(`invisible`)
        } else {
            letsgoButton.classList.add(`invisible`)
        }
    } catch (e) {
        letsgoButton.classList.add(`invisible`)
    }

}

letsgoButton.addEventListener('click', postSimpleDungeon)


function isSubset(array1, array2) {
    // returns true if array2 is a subset of array1

    return array2.every(function(element) {
        return array1.includes(element);
    });
}

function camelize(str) {
    return str.replace(/(?:^\w|[A-Z]|\b\w)/g, function(word, index) {
        return index === 0 ? word.toLowerCase() : word.toUpperCase();
    }).replace(/\s+/g, '');
}

async function postSimpleDungeon(clickEvent) {
    //gather data
    let simpleDungeonData = {}
    Array.from(document.querySelectorAll(`*[data]`)).forEach((node) => {
        simpleDungeonData[camelize(node.tagName.toLowerCase().split('-').join(" "))] = JSON.parse(node.getAttribute('data'));
    });
    simpleDungeonData.startDate = dayjs().subtract(60, 'd').format(`YYYY-MM-DD`);
    simpleDungeonData.endDate = dayjs().format(`YYYY-MM-DD`);

    //show loader
    setTimeout(() => {
        Array.from(document.body.querySelectorAll('*')).forEach((node) => {
            node.setAttribute('hidden', true)
        });
        const loader = document.createElement('dm-loader');
        loader.appendAfter(document.querySelector('dm-header-lite'));
    }, 500);

    //fetch
    mixpanel.track('lets go!')
    let createSimpleDungeon = await fetch(`/simpleDungeon?uuid=${dm.uuid}`, {
            method: 'POST',
            mode: 'cors',
            cache: 'no-cache',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json'
            },
            redirect: 'follow',
            referrerPolicy: 'no-referrer',
            body: JSON.stringify(simpleDungeonData)
        })
        .then((res) => res.text())
        .then((response) => {
            //open proj in new window
            //NOTE: pop up blockers are a problem
            let projUrl = new URL(response);
            window.open(projUrl, "_blank");

            //
            // Object.assign(document.createElement('a'), {
            //     target: '_blank',
            //     href: response,
            //   }).click();

            //show everything again
            Array.from(document.body.querySelectorAll('*')).forEach((node) => {
                node.removeAttribute('hidden', false)
            });

            //remove loader
            document.querySelector('dm-loader').remove();
            mixpanel.track('complete');

            
            if (dm.mode !== 'dev') {
                window.location.href = response
            }

        }).catch((err) => {

            alert(`something failed; let AK know, he'll know what to do...`)

            if (dm.mode === 'dev') {
                //show everything again
                Array.from(document.body.querySelectorAll('*')).forEach((node) => {
                    node.removeAttribute('hidden', false)
                });

                //remove loader
                document.querySelector('dm-loader').remove();
            }
        });




}