const express = require('express');
const controller = require('../controllers/partsManagementController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('production_engineer'));

router.get('/', controller.getParts);
router.post('/', controller.createPart);
router.put('/:id', controller.updatePart);
router.patch('/:id/status', controller.updatePartStatus);

module.exports = router;
