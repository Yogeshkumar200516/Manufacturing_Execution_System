const express = require('express');
const controller = require('../controllers/managerDashboardController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('plant_manager'));

router.get('/', controller.getManagerDashboardData);

module.exports = router;
