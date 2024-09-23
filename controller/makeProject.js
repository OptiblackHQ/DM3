const fetch = require('node-fetch');


async function main(creds, name, appName, orgId = `328203`) {
    const auth = Buffer.from(`${creds.acct}:${creds.secret}`).toString('base64')
    const headers = {
        "Content-Type": 'application/json',
        Authorization: `Basic ${auth}`
    }
    
        //create project
        const createProjectUrl = `https://mixpanel.com/api/app/organizations/${orgId}/create-project`
        const createProjectPayload = {
            cluster_id: 1,
            project_name: name,
            timezone_id: 404
        }
        const opts = {
            method: 'post',
            body: JSON.stringify(createProjectPayload),
            headers

        }
        const reqCreateProj = await fetch(createProjectUrl, opts)
        const projectCreated = await reqCreateProj.json();
        const projectId = projectCreated.results.id

        //share project with everyone
        const shareAccessUrl = `https://mixpanel.com/organizations/${orgId}/add-users-to-project/`
        const shareProjectPayload = {
            "isInviteRequestAcceptance": false,
            "id": projectId,
            "users": [{ "email": "$all_users", "role": "admin" }]
        }
        opts.body = JSON.stringify(shareProjectPayload);
        const reqShareProj = await fetch(shareAccessUrl, opts);
        const projectShared = await reqShareProj.json();
    

    return {
        projectCreated,
        projectShared,
        ids: {
            orgId,
            projectId
        }
    }
}





module.exports = main