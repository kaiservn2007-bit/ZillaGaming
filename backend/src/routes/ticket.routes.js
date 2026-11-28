const express = require('express');
const router = express.Router();
const {
  getTickets, getTicketById, createTicket, updateTicket, deleteTicket, cleanupCompletedTickets, cleanupAllTickets
} = require('../controllers/ticket.controller');
const { getComments, createComment } = require('../controllers/comment.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');

// Tất cả routes đều yêu cầu đăng nhập
router.use(authenticate);

// Ticket CRUD
router.get('/', getTickets);
router.post('/', createTicket);
router.delete('/cleanup', authorize('admin'), cleanupAllTickets);
router.delete('/cleanup/completed', authorize('admin'), cleanupCompletedTickets);
router.get('/:id', getTicketById);
router.put('/:id', authorize('admin', 'agent'), updateTicket);
router.delete('/:id', deleteTicket);

// Comments trên ticket
router.get('/:id/comments', getComments);
router.post('/:id/comments', createComment);

module.exports = router;
