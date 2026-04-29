const express = require('express');
const controller = require('../controllers/hardwareMappingController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('production_engineer'));

router.get('/', controller.getHardwareMappingData);
router.post('/devices', controller.createDevice);
router.put('/devices/:id', controller.updateDevice);
router.post('/trolleys', controller.createTrolley);
router.put('/trolleys/:id', controller.updateTrolley);
router.post('/pallets', controller.createPallet);
router.put('/pallets/:id', controller.updatePallet);
router.post('/slots', controller.createSlot);
router.put('/slots/:id', controller.updateSlot);
router.post('/slot-mappings', controller.upsertSlotPartMapping);

module.exports = router;
