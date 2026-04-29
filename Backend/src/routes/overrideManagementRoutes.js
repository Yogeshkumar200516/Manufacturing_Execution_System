const express = require('express');
const controller = require('../controllers/overrideManagementController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('line_supervisor'));

router.get('/', controller.getOverrideManagementData);
router.patch('/:id/review', controller.reviewOverrideRequest);

module.exports = router;
