const fetch = require('node-fetch');

async function main(creds, projectId, appName = ``, workspace) {
    const auth = Buffer.from(`${creds.acct}:${creds.secret}`).toString('base64')
    const headers = {
        "Content-Type": 'application/json',
        Authorization: `Basic ${auth}`
    }
    const opts = {
        method: 'post',
        body: ``,
        headers

    }

    //get workspace info
    let workspaceId;    
    if (!workspace) {
        const workspaceUrl = `https://mixpanel.com/api/app/projects/${projectId}/workspaces`
        const getWorkspace = await fetch(workspaceUrl, { method: 'GET', headers });
        const workspaceData = await getWorkspace.json();
        workspaceId = workspaceData.results[0].id
    }
    else {
        workspaceId = workspace
    }

    //create a dashboard
    const createDashUrl = `https://mixpanel.com/api/app/workspaces/${workspaceId}/dashboards/`;
    const createDashPayload = {
        "title": `📊 ${appName}: Core Metrics`,
        "description": "build 🔨 → measure 📏 → look 👀  → grow 🌱 → succeed 📈 ",
        "global_access_type": "on"
    }
    opts.body = JSON.stringify(createDashPayload);
    const reqDashCreate = await fetch(createDashUrl, opts);
    const dashCreated = await reqDashCreate.json();
    const dashId = dashCreated.results.id

    //share dashboard with everyone
    const shareDashUrl = `https://mixpanel.com/api/app/projects/${projectId}/shared-entities/dashboards/${dashId}/upsert`
    const shareDashPayload = {
        "id": dashId,
        "projectShares": [{
            "id": projectId,
            "canEdit": true
        }]
    }
    opts.body = JSON.stringify(shareDashPayload);
    const reqShareDash = await fetch(shareDashUrl, opts);
    const dashShared = await reqShareDash.json();

    //pin the dashboard to the project
    const pinUrl = `https://mixpanel.com/api/app/workspaces/${workspaceId}/dashboards/${dashId}/pin/`
    const pinPayload = {}
    opts.body = JSON.stringify(pinPayload);
    const reqPinDash = await fetch(pinUrl, opts);
    const dashPinned = await reqPinDash.json();


    return {
        dashCreated,
        dashShared,
        dashPinned,
        ids: {
            workspaceId,
            dashId
        }
    }

}







module.exports = main