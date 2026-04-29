const express = require('express');
const controller = require('../controllers/bomApprovalController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('plant_manager'));

router.get('/', controller.getBomApprovalData);
router.patch('/:id/approve', controller.approveBom);
router.patch('/:id/reject', controller.rejectBom);

module.exports = router;
