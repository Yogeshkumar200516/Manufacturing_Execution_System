const express = require('express');
const controller = require('../controllers/workOrderManagementController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('line_supervisor'));

router.get('/', controller.getWorkOrders);
router.post('/', controller.createWorkOrder);
router.put('/:id', controller.updateWorkOrder);
router.patch('/:id/status', controller.updateWorkOrderStatus);
router.post('/bulk-release', controller.bulkReleaseWorkOrders);

module.exports = router;
