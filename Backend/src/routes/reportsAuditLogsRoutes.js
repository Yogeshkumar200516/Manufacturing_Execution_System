const express = require('express');
const controller = require('../controllers/reportsAuditLogsController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('plant_manager'));

router.get('/', controller.getReportsAuditLogsData);
router.post('/export', controller.exportReportsAuditLogs);

module.exports = router;
