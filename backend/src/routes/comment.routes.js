const express = require('express');
const router = express.Router();
const { deleteComment } = require('../controllers/comment.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);
router.delete('/:id', deleteComment);

module.exports = router;
