const fetch = require('node-fetch');


async function main(creds = { acct: ``, secret: `` }, token = ``) {
    try {
        let authString = 'Basic ' + Buffer.from(creds.acct + ":" + creds.secret).toString('base64');

        //get orgId
        let meAPI = `https://mixpanel.com/api/app/me`
        let orgId = await fetch(meAPI, {
            method: `GET`,
            headers: {
                Authorization: authString
            }
        }).then(response => response.json()).then((data) => {
            return Object.keys(data.results.organizations)[0]?.toString()
        });

        //this works at the org level
        try {
            //get projectId
            let projectsAPI = `https://mixpanel.com/organizations/${orgId}/projects`
            let projectId = await fetch(projectsAPI, {
                method: `GET`,
                headers: {
                    Authorization: authString
                }
            }).then(response => response.json()).then((data) => {
                let project = data.results.filter((proj) => proj.token === token)[0]
                return project.id?.toString()
            });

            //get workspaceId
            let workspaceAPI = `https://mixpanel.com/api/app/projects/${projectId}/workspaces`
            let workspaceId = await fetch(workspaceAPI, {
                method: `GET`,
                headers: {
                    Authorization: authString
                }
            }).then(response => response.json()).then((data) => {
                let workspace = data.results[0]
                return workspace.id?.toString()
            });

            return {
                orgId,
                projectId,
                workspaceId,
            }
        }

        //this works at the project level
        catch (e) {
            let meAttempt = (await fetch(meAPI, {
                method: `GET`,
                headers: {
                    Authorization: authString
                }
            }).then(response => response.json())).results

            let workspaceId = Number(Object.keys(meAttempt.workspaces)[0]);
            let projectId = Number(Object.keys(meAttempt.projects)[0]);
            return {
                orgId,
                projectId,
                workspaceId,
            }
        }

       
    } catch (e) {
        console.error(`could not resolve ids!`)
        console.error(e.message)
        return {
            orgId: ``,
            projectId: ``,
            workspaceId: ``
        }
    }
}


module.exports = main