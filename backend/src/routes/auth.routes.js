const express = require('express');
const router = express.Router();
const { login, register, getMe, resetAccounts } = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');

router.post('/login', login);
router.post('/register', register);
router.get('/me', authenticate, getMe);
router.post('/reset-accounts', authenticate, authorize('admin'), resetAccounts);

module.exports = router;
