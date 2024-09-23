const express = require('express');
const router = express.Router();
const jsforce = require('jsforce');

//yea... i know... sorry 
const credentials = {
    u: `aaron.krivitzky@mixpanel.com`,
    p: `mixp@nel2287oCBfeYcKMzZY5uFfxGIAmE0l`
}


// POST to /sfdcValidate
router.get('/', async function(req, res, next) {
    let sfdcID = req.query.id;
    let result = await querySalesforceForOpp(sfdcID);
    res.send(result);
    
});

module.exports = router;


async function querySalesforceForOpp(id) {
    const conn = new jsforce.Connection();
    let auth = await conn.login(credentials.u, credentials.p);
    let oppName;
    try {
        let oppInfo = await conn.sobject("Opportunity").retrieve(id);        
        let oppOwner = await conn.sobject("User").retrieve(oppInfo.OwnerId);
        oppName = `${oppInfo.Account_Name_del__c} - ${oppInfo.Name} (${oppOwner.Name} : ${oppOwner.User_Role_Name__c})`
    }
    catch (e) {
        oppName = `fail; are you sure that's an opportunity?`
    }

    return oppName
    
}