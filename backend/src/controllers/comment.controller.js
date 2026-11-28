const ticketStore = require('../services/ticketStore');
const userStore = require('../services/userStore');
const COMMENT_METADATA_MARKER = '\n\n[ZILLA_COMMENT_METADATA]\n';

function decodeComment(content) {
  const markerIndex = content.lastIndexOf(COMMENT_METADATA_MARKER);
  if (markerIndex < 0) return { content, attachments: [] };
  try {
    const metadata = JSON.parse(content.slice(markerIndex + COMMENT_METADATA_MARKER.length));
    return {
      content: content.slice(0, markerIndex),
      attachments: Array.isArray(metadata.attachments) ? metadata.attachments : [],
    };
  } catch (error) {
    console.error('Invalid comment evidence metadata:', error);
    return { content, attachments: [] };
  }
}

function enrichComment(comment) {
  const author = userStore.findUserById(comment.user_id);
  return {
    ...comment,
    author_name: author?.full_name || null,
    author_role: author?.role || null,
    author_avatar_url: author?.avatar_url || null,
    ...decodeComment(comment.content),
  };
}

async function getAccessibleTicket(ticketId, user) {
  const ticket = await ticketStore.findTicket(ticketId);
  if (!ticket) return { ticket: null, forbidden: false };
  const forbidden = user.role === 'customer' && String(ticket.creator_id) !== String(user.user_id);
  return { ticket, forbidden };
}

const getComments = async (req, res) => {
  try {
    const { ticket, forbidden } = await getAccessibleTicket(req.params.id, req.user);
    if (!ticket) return res.status(404).json({ success: false, message: 'Ticket không tồn tại.' });
    if (forbidden) return res.status(403).json({ success: false, message: 'Không có quyền xem comment của ticket này.' });

    const comments = await ticketStore.listComments(req.params.id);
    res.json({ success: true, data: comments.map(enrichComment) });
  } catch (err) {
    console.error('getComments error:', err);
    res.status(500).json({ success: false, message: 'Không thể tải bình luận.' });
  }
};

const createComment = async (req, res) => {
  try {
    const { content } = req.body;
    const attachments = Array.isArray(req.body.attachments) ? req.body.attachments : [];
    const commentText = typeof content === 'string' ? content.trim() : '';
    if (!commentText && attachments.length === 0) {
      return res.status(400).json({ success: false, message: 'Hãy nhập nội dung hoặc đính kèm ảnh/video minh chứng.' });
    }
    if (attachments.some(file => (
      !file
      || typeof file.name !== 'string'
      || typeof file.type !== 'string'
      || typeof file.dataUrl !== 'string'
      || !/^(image|video)\//.test(file.type)
      || !file.dataUrl.startsWith(`data:${file.type};base64,`)
    ))) {
      return res.status(400).json({ success: false, message: 'Tệp minh chứng không hợp lệ. Chỉ chấp nhận ảnh và video.' });
    }

    const { ticket, forbidden } = await getAccessibleTicket(req.params.id, req.user);
    if (!ticket) return res.status(404).json({ success: false, message: 'Ticket không tồn tại.' });
    if (forbidden) return res.status(403).json({ success: false, message: 'Không có quyền comment trên ticket này.' });

    const storedContent = attachments.length
      ? `${commentText}${COMMENT_METADATA_MARKER}${JSON.stringify({ attachments })}`
      : commentText;
    const comment = await ticketStore.createComment({
      ticket_id: ticket.ticket_id,
      user_id: req.user.user_id,
      content: storedContent,
      is_ai_generated: false,
      created_at: new Date().toISOString(),
    });

    if (req.user.role !== 'customer' && ticket.status === 'open') {
      await ticketStore.updateTicket(ticket.ticket_id, {
        status: 'in_progress',
        updated_at: new Date().toISOString(),
      });
    }

    res.status(201).json({
      success: true,
      message: 'Comment đã được thêm.',
      data: enrichComment(comment),
    });
  } catch (err) {
    console.error('createComment error:', err);
    res.status(500).json({ success: false, message: 'Không thể lưu bình luận.' });
  }
};

const deleteComment = async (req, res) => {
  try {
    const comment = await ticketStore.findComment(req.params.id);
    if (!comment) return res.status(404).json({ success: false, message: 'Comment không tồn tại.' });
    if (req.user.role !== 'admin' && String(comment.user_id) !== String(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Không có quyền xóa comment này.' });
    }
    await ticketStore.deleteComment(comment.comment_id);
    res.json({ success: true, message: 'Comment đã được xóa.' });
  } catch (err) {
    console.error('deleteComment error:', err);
    res.status(500).json({ success: false, message: 'Không thể xóa bình luận.' });
  }
};

module.exports = { getComments, createComment, deleteComment };
