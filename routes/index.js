const express = require('express');
const router = express.Router();


// GET to /
router.get('/', function(req, res, next) {
    // dev cookie?
    // https://stackoverflow.com/a/52795903/4808195
    // res.cookie('devMode', 'tobi', {
    //     expires: 0
    // });
    res.render('index');
});

module.exports = router;