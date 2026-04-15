const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { getProfile, updateProfile, changePassword } = require('../controllers/profileController');

router.use(authenticate);

router.get('/', getProfile);
router.put('/update', updateProfile);
router.put('/change-password', changePassword);

module.exports = router;
