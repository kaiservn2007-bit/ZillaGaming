const express = require('express');
const router = express.Router();
const { summarizeTicket, suggestResponses, chat } = require('../controllers/ai.controller');
const multiModelAIController = require('../controllers/multiModelAI.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/role.middleware');

router.use(authenticate);

router.get('/models', multiModelAIController.getModels);
router.post('/classify-ticket', multiModelAIController.classifyTicket);
router.post('/diagnose-ticket', multiModelAIController.diagnoseTicket);
router.post('/chat', chat);

router.post('/summarize/:ticketId', authorize('admin', 'agent'), summarizeTicket);
router.post('/suggest/:ticketId', authorize('admin', 'agent'), suggestResponses);

module.exports = router;
