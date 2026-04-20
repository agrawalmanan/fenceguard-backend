const express    = require('express');
const router     = express.Router();
const controller = require('../controllers/dataController');
const { validateDataPayload } = require('../middleware/validate');

router.post('/data',        validateDataPayload, controller.receiveData);
router.post('/events',      controller.logEvent);
router.post('/switchovers', controller.logSwitchover);
router.get('/latest',       controller.getLatest);
router.get('/status',       controller.getStatus);

module.exports = router;