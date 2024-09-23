const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const fetch = require('node-fetch');


async function main(dungeonId, dungeonSpec, isRefresh = false) {
    let mainFolderPath = path.resolve(`dungeonDatasets`, dungeonId);
    let dataFolderPath = path.resolve(`dungeonDatasets`, dungeonId, `data`);
    let specFilePath = path.resolve(`dungeonDatasets`, dungeonId, `spec-ui-${dungeonId}.json`);
    let specString = JSON.stringify(dungeonSpec, null, 2);

    console.log(`creating ${mainFolderPath}`);
    let mainFolder = await fs.mkdir(mainFolderPath, {
        recursive: true
    });
    let specFile = await fs.writeFile(specFilePath, specString);
    let dataFolder = await fs.mkdir(dataFolderPath, {
        recursive: true
    });

    fsSync.closeSync(fsSync.openSync(`${dataFolderPath}/payloadData-events.txt`, 'w'));
    fsSync.closeSync(fsSync.openSync(`${dataFolderPath}/payloadData-people.txt`, 'w'));
    fsSync.closeSync(fsSync.openSync(`${dataFolderPath}/payloadData-groups.txt`, 'w'));

    if (!isRefresh && process.env.NODE_ENV !== `dev`) {
        console.log(`saving ${dungeonId}.json to google drive`);
        saveToDrive(dungeonId, specString);
    }

    return {
        mainFolder: mainFolder,
        dataFolder: dataFolder
    };
}


async function saveToDrive(dungeonId, specString) {
    let url = `https://hooks.zapier.com/hooks/catch/626616/bos1zdz?name=${dungeonId}`;

    let options = {
        method: 'POST',
        headers: {
            'Content-Type': 'text/plain'
        },
        body: specString
    };

    return await fetch(url, options)
        .then(res => res.json())
        .catch(err => console.error('error:' + err));

}

module.exports = main;