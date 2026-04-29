const express = require('express');
const controller = require('../controllers/bomManagementController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('production_engineer'));

router.get('/', controller.getBomManagementData);
router.post('/', controller.createBom);
router.put('/:id', controller.updateBom);
router.patch('/:id/submit', controller.submitBomForApproval);

module.exports = router;
