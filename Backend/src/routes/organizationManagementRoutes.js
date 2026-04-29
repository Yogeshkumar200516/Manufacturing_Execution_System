const express = require('express');
const controller = require('../controllers/organizationManagementController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('plant_manager'));

router.get('/', controller.getOrganizationHierarchy);
router.post('/plants', controller.createPlant);
router.put('/plants/:id', controller.updatePlant);
router.post('/lines', controller.createLine);
router.put('/lines/:id', controller.updateLine);
router.post('/stations', controller.createStation);
router.put('/stations/:id', controller.updateStation);

module.exports = router;
