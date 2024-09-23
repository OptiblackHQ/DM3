// zoom settings
const zoom = localStorage.getItem('zoom');
if (zoom) {
    document.body.style.zoom = Number(zoom);
    localStorage.clear();
}

const uuid = localStorage.getItem('uuid');
if (!uuid) {
    const uuid = dm.methods.makeID();
    localStorage.setItem('uuid', uuid);
}

//cookies stuff
let parsedCookie = Object.fromEntries(document.cookie.split('; ').map(x => x.split('=')));
dm.mode = parsedCookie.mode || "unknown";

//id mgmt from okta cookie
try {
    dm.currentUser = parsedCookie.user ? decodeURIComponent(parsedCookie.user).split(':')[1] : "unknown";
}
catch (e) {
    mixpanel.track('auth/cookies error', {"error": e, "data": parsedCookie.user});
    console.log('error with parsing cookies!');    
    console.log(e);
}


//page warning stuff
if (dm.mode.includes('prod')) {
    window.onbeforeunload = function () {
        return "any unsaved dungeon will be gone FOREVER";
    };
}

//init tracking
mixpanel.init("51400bd3120a510b90a42bb3932c55f4", {
    batch_requests: true,
    persistence: "localStorage",
    loaded: function (mixpanel) {
        mixpanel.register({
            "env": dm.mode,
            "is server?": false
        });
        mixpanel.track('app loaded');        
        if (dm.currentUser !== "unknown") {
            try {
                mixpanel.identify(dm.currentUser);
                mixpanel.people.set({$name: dm.currentUser, $email: dm.currentUser});
            }
            catch (e) {
                mixpanel.track('identify error', {"error": e.message, "data": parsedCookie.user});
            }
        }
        dm.uuid = mixpanel.get_distinct_id();
        if (dm.uuid.includes("@mixpanel.com") && dm.currentUser === `unknown`) {
            dm.currentUser = mixpanel.get_distinct_id();
        }
        const mpLoaded = new Event('mpLoaded');
        window.dispatchEvent(mpLoaded);
    }
})