const express = require('express');
const controller = require('../controllers/sessionSummaryController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('operator'));

router.get('/', controller.getSessionSummaryData);

module.exports = router;
