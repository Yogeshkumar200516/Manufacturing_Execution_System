const express = require('express');
const controller = require('../controllers/overrideRequestController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('operator'));

router.get('/', controller.getOverrideRequestsForOperator);
router.post('/', controller.createOverrideRequest);

module.exports = router;
