const express = require('express');
const controller = require('../controllers/pickExecutionController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('operator'));

router.get('/', controller.getPickExecutionData);
router.post('/sessions', controller.startPickSession);
router.post('/sessions/:session_id/events', controller.recordPickEvent);

module.exports = router;
