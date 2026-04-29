const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.get('/stations', authController.getStationOptions);
router.post('/login', authController.login);

module.exports = router;
