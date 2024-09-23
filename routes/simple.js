const express = require('express');
const router = express.Router();
const fs = require('fs').promises
const path = require('path')


// GET to /lite or /simple
router.get('/', async function(req, res, next) {

    let page = await fs.readFile(path.resolve('./ui/simple.html'), 'utf8');
    res.send(page);

});

module.exports = router;