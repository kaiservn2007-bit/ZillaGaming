const express = require('express');
const router = express.Router();
const { getUsers, createUser, updateUser, updateMyAvatar, deleteUser } = require('../controllers/user.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');

router.use(authenticate);

router.put('/me/avatar', updateMyAvatar);
router.get('/', authorize('admin', 'agent'), getUsers);
router.post('/', authorize('admin'), createUser);
router.put('/:id', authorize('admin'), updateUser);
router.delete('/:id', authorize('admin'), deleteUser);

module.exports = router;
