const express = require('express');
const controller = require('../controllers/assemblySequenceController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('production_engineer'));

router.get('/', controller.getAssemblySequenceData);
router.post('/', controller.createSequence);
router.put('/:id', controller.updateSequence);
router.post('/:id/test-run', controller.testRunSequence);

module.exports = router;
