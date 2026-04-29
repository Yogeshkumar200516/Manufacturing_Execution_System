const express = require('express');
const controller = require('../controllers/configurationRulesController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('production_engineer', 'plant_manager'));

router.get('/', controller.getConfigurationRulesData);
router.patch('/alert-rule/:id', controller.updateAlertRule);
router.patch('/led-rule/:id', controller.updateLedRule);
router.patch('/voice-prompt/:id', controller.updateVoicePrompt);

module.exports = router;
