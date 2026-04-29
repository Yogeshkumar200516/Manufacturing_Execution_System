const express = require('express');
const controller = require('../controllers/systemSettingsController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('plant_manager'));

router.get('/', controller.getSystemSettingsData);
router.patch('/setting/:id', controller.updateSystemSetting);
router.patch('/hardware-threshold/:id', controller.updateHardwareThreshold);
router.patch('/alert-rule/:id', controller.updateAlertRule);
router.patch('/led-rule/:id', controller.updateLedRule);
router.patch('/voice-prompt/:id', controller.updateVoicePrompt);

module.exports = router;
