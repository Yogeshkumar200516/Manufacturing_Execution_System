const express = require('express');
const controller = require('../controllers/liveDashboardController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('line_supervisor'));

router.get('/', controller.getLiveDashboardData);

module.exports = router;
