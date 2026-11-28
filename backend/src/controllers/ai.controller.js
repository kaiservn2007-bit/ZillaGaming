const supabase = require('../db');
const aiService = require('../services/ai.service');
const ticketStore = require('../services/ticketStore');
const userStore = require('../services/userStore');

async function loadTicket(ticketId) {
  const storedTicket = await ticketStore.findTicket(ticketId);
  if (storedTicket) {
    const categories = await ticketStore.listCategories();
    const category = categories.find(item => String(item.category_id) === String(storedTicket.category_id));
    return { ...storedTicket, category_name: category?.name || null };
  }
  const { data: ticket, error } = await supabase
    .from('tickets')
    .select('*')
    .eq('ticket_id', ticketId)
    .maybeSingle();
  if (error) throw error;
  if (!ticket) return null;

  if (ticket.category_id) {
    const { data: category, error: categoryError } = await supabase
      .from('categories')
      .select('name')
      .eq('category_id', ticket.category_id)
      .maybeSingle();
    if (categoryError) throw categoryError;
    ticket.category_name = category ? category.name : null;
  }
  return ticket;
}

async function loadTicketComments(ticketId, descending = false, limit) {
  const isLocalTicket = Boolean(await ticketStore.findTicket(ticketId));
  const storedComments = await ticketStore.listComments(ticketId);
  if (isLocalTicket || storedComments.length) {
    const comments = storedComments.map(comment => {
      const author = userStore.findUserById(comment.user_id);
      return {
        ...comment,
        author_name: author?.full_name || null,
        author_role: author?.role || null,
      };
    });
    const ordered = descending ? comments.reverse() : comments;
    return limit ? ordered.slice(0, limit) : ordered;
  }
  let query = supabase
    .from('comments')
    .select('comment_id, user_id, content, is_ai_generated, created_at')
    .eq('ticket_id', ticketId)
    .order('created_at', { ascending: !descending });
  if (limit) query = query.limit(limit);
  const { data: comments, error } = await query;
  if (error) throw error;
  if (!comments.length) return [];

  const userIds = [...new Set(comments.map(comment => comment.user_id))];
  const { data: users, error: usersError } = await supabase
    .from('users')
    .select('user_id, full_name, role')
    .in('user_id', userIds);
  if (usersError) throw usersError;
  const usersById = new Map(users.map(user => [String(user.user_id), user]));
  const result = comments.map(comment => {
    const author = usersById.get(String(comment.user_id));
    return {
      ...comment,
      author_name: author ? author.full_name : null,
      author_role: author ? author.role : null,
    };
  });
  return descending ? result.reverse() : result;
}

const summarizeTicket = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const ticket = await loadTicket(ticketId);
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket không tồn tại.' });
    }

    const comments = await loadTicketComments(ticketId);
    const preferredModel = req.body?.preferredModel || req.body?.model || process.env.OPENAI_MODEL || 'gpt-4o';
    const summary = await aiService.summarizeTicket(ticket, comments, preferredModel);

    const storedTicket = await ticketStore.findTicket(ticketId);
    if (storedTicket) {
      await ticketStore.updateTicket(ticketId, { ai_summary: summary, updated_at: new Date().toISOString() });
    } else {
      const { error } = await supabase
        .from('tickets')
        .update({ ai_summary: summary, updated_at: new Date().toISOString() })
        .eq('ticket_id', ticketId);
      if (error) throw error;
    }

    res.json({ success: true, data: { summary } });
  } catch (err) {
    console.error('summarizeTicket error:', err);
    if (err.code === 'insufficient_quota' || err.status === 429) {
      return res.status(429).json({ success: false, message: 'API quota đã hết. Vui lòng kiểm tra OpenAI account.' });
    }
    res.status(500).json({ success: false, message: 'Không thể tạo tóm tắt ticket.' });
  }
};

const suggestResponses = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const ticket = await loadTicket(ticketId);
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket không tồn tại.' });
    }

    const comments = await loadTicketComments(ticketId, true, 10);
    const preferredModel = req.body?.preferredModel || req.body?.model || process.env.OPENAI_MODEL || 'gpt-4o';
    const suggestions = await aiService.suggestResponses(ticket, comments, preferredModel);
    res.json({ success: true, data: { suggestions } });
  } catch (err) {
    console.error('suggestResponses error:', err);
    res.status(500).json({ success: false, message: 'Không thể tạo gợi ý phản hồi.' });
  }
};

const chat = async (req, res) => {
  const { messages, context } = req.body || {};
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 30
    || messages.some(message => !message || !['user', 'assistant'].includes(message.role)
      || typeof message.content !== 'string' || !message.content.trim() || message.content.length > 4000)) {
    return res.status(400).json({ success: false, message: 'Tin nhắn chat không hợp lệ (tối đa 30 tin, mỗi tin tối đa 4.000 ký tự).' });
  }
  if (context !== undefined && (
    !context || typeof context !== 'object' || Array.isArray(context)
    || ['title', 'description', 'product', 'category', 'status'].some(key => (
      context[key] !== undefined && (typeof context[key] !== 'string' || context[key].length > (key === 'description' ? 10000 : 300))
    ))
    || (context.comments !== undefined && (
      !Array.isArray(context.comments) || context.comments.length > 50
      || context.comments.some(comment => !comment || typeof comment !== 'object'
        || typeof comment.content !== 'string' || comment.content.length > 2000
        || (comment.author_name !== undefined && (typeof comment.author_name !== 'string' || comment.author_name.length > 120)))
    ))
  )) {
    return res.status(400).json({ success: false, message: 'Ngữ cảnh ticket không hợp lệ hoặc vượt giới hạn cho phép.' });
  }
  try {
    const safeContext = context ? {
      title: typeof context.title === 'string' ? context.title : '',
      description: typeof context.description === 'string' ? context.description : '',
      product: typeof context.product === 'string' ? context.product : '',
      category: typeof context.category === 'string' ? context.category : '',
      status: typeof context.status === 'string' ? context.status : '',
      comments: Array.isArray(context.comments) ? context.comments.slice(-10).map(comment => ({
        author_name: typeof comment.author_name === 'string' ? comment.author_name.slice(0, 120) : 'Người dùng',
        content: comment.content,
      })) : [],
    } : undefined;
    const preferredModel = req.body?.preferredModel || req.body?.model || req.body?.modelId || req.body?.provider || 'auto';
    const response = await aiService.chat(messages.slice(-20), preferredModel, safeContext);
    return res.json({ success: true, data: { answer: response.result, model: response.model, modelName: response.modelName } });
  } catch (error) {
    console.error('AI chat error:', error);
    if (error.code === 'insufficient_quota' || error.status === 429) {
      return res.status(429).json({ success: false, message: 'AI hiện đã hết hạn mức. Vui lòng thử lại sau.' });
    }
    return res.status(502).json({ success: false, message: 'Không thể xử lý yêu cầu chat AI.' });
  }
};

module.exports = { summarizeTicket, suggestResponses, chat };
