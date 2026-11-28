const aiService = require('../services/ai.service');

function isNonEmptyString(value, maxLength) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

function sendError(res, error) {
  console.error('Multi-model AI request failed:', error);
  return res.status(502).json({ success: false, message: error.message || 'Không thể xử lý yêu cầu AI.' });
}

function getPreferredModel(body) {
  return body.preferredModel || body.model || body.modelId || body.provider || 'auto';
}

function getModels(req, res) {
  try {
    const models = typeof aiService.getModelList === 'function'
      ? aiService.getModelList()
      : typeof aiService.getModels === 'function'
        ? aiService.getModels()
        : [];
    return res.status(200).json({ success: true, data: Array.isArray(models) ? models : [] });
  } catch (error) {
    console.error('Không thể tải trạng thái model:', error);
    return res.status(200).json({ success: true, data: [] });
  }
}

async function classifyTicket(req, res) {
  const { subject, description, productName = '' } = req.body || {};
  if (!isNonEmptyString(subject, 200) || !isNonEmptyString(description, 10000) || typeof productName !== 'string') {
    return res.status(400).json({ success: false, message: 'Vui lòng nhập tiêu đề và mô tả hợp lệ (tối đa 10.000 ký tự).' });
  }
  try {
    const data = await aiService.classifyTicket({
      subject,
      description,
      productName: productName.slice(0, 300),
      preferredModel: getPreferredModel(req.body || {}),
    });
    return res.json({ success: true, data });
  } catch (error) {
    return sendError(res, error);
  }
}

async function diagnoseTicket(req, res) {
  const { ticket, comments = [] } = req.body || {};
  if (!ticket || typeof ticket !== 'object' || Array.isArray(ticket) || !Array.isArray(comments)) {
    return res.status(400).json({ success: false, message: 'Thông tin ticket hoặc trao đổi không hợp lệ.' });
  }
  if (!isNonEmptyString(ticket.title, 200) || typeof ticket.description !== 'string' || ticket.description.length > 10000
    || comments.length > 100
    || comments.some(comment => !comment || typeof comment.content !== 'string' || comment.content.length > 4000)) {
    return res.status(400).json({ success: false, message: 'Nội dung ticket hoặc trao đổi vượt giới hạn cho phép.' });
  }
  try {
    const safeTicket = {
      title: ticket.title,
      description: ticket.description,
      product: typeof ticket.product === 'string' ? ticket.product.slice(0, 300) : '',
      category: typeof ticket.category === 'string' ? ticket.category.slice(0, 100) : '',
      priority: typeof ticket.priority === 'string' ? ticket.priority : '',
      status: typeof ticket.status === 'string' ? ticket.status : '',
    };
    const safeComments = comments.map(comment => ({
      author_name: typeof comment.author_name === 'string' ? comment.author_name.slice(0, 120) : 'Khách hàng',
      content: comment.content,
    }));
    const data = await aiService.diagnoseTicket(safeTicket, safeComments, getPreferredModel(req.body || {}));
    return res.json({ success: true, data });
  } catch (error) {
    return sendError(res, error);
  }
}

module.exports = { getModels, classifyTicket, diagnoseTicket };
