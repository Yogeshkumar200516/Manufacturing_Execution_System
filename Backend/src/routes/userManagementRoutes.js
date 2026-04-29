const express = require('express');
const controller = require('../controllers/userManagementController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('plant_manager'));

router.get('/', controller.getUsers);
router.post('/', controller.createUser);
router.put('/:id', controller.updateUser);
router.patch('/:id/status', controller.updateUserStatus);

module.exports = router;
