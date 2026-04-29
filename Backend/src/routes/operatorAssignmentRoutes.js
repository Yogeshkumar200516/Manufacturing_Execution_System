const express = require('express');
const controller = require('../controllers/operatorAssignmentController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('line_supervisor'));

router.get('/', controller.getOperatorAssignments);
router.post('/', controller.assignOperator);
router.post('/shift-assignments', controller.createShiftAssignment);
router.patch('/:id/unassign', controller.unassignOperator);

module.exports = router;
