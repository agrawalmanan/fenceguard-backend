const express    = require('express');
const router     = express.Router();
const controller = require('../controllers/settingsController');

router.get('/settings',  controller.getSettings);
router.put('/settings',  controller.updateSettings);

module.exports = router;