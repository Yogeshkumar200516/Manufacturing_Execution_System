const express = require('express');
const controller = require('../controllers/errorLogsController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('line_supervisor'));

router.get('/', controller.getErrorLogsData);
router.patch('/:id/acknowledge', controller.acknowledgeErrorLog);
router.patch('/:id/resolve', controller.resolveErrorLog);
router.patch('/:id/escalate', controller.escalateErrorLog);

module.exports = router;
