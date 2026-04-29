const express = require('express');
const controller = require('../controllers/shiftReportsController');
const { authenticateToken, authorizeRoles } = require('../middlewares/auth');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('line_supervisor'));

router.get('/', controller.getShiftReportsData);
router.patch('/:id/sign-off', controller.signOffShiftReport);

module.exports = router;
