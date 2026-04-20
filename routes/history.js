const express    = require('express');
const router     = express.Router();
const controller = require('../controllers/historyController');

router.get('/history',     controller.getHistory);
router.get('/events',      controller.getEvents);
router.get('/switchovers', controller.getSwitchovers);
router.get('/stats',       controller.getStats);
router.delete('/clear',    controller.clearData);

module.exports = router;