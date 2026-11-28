const supabase = require('../db');
const crypto = require('crypto');
const {
  saveTicketEvidence,
  saveOfflineTicket,
  listOfflineTickets,
  readTicketEvidenceRecord,
  deleteTicketEvidence,
} = require('../services/ticketEvidenceStore');
const userStore = require('../services/userStore');
const ticketStore = require('../services/ticketStore');
const {
  setTicketPriority,
  setTicketPriorities,
  getTicketPriorities,
  deleteTicketPriorities,
} = require('../services/ticketPriorityStore');

const priorities = ['low', 'normal', 'high', 'urgent'];
const statuses = ['open', 'in_progress', 'resolved', 'closed'];
const TICKET_METADATA_MARKER = '\n\n[ZILLA_TICKET_METADATA]\n';

function isPriorityEnumError(error) {
  return error?.code === '22P02'
    || /ticket_priority.*enum|enum.*ticket_priority|invalid input value for enum/i.test(error?.message || '');
}

function encodeTicketDescription(description, product, productDetails, attachments, userPriority) {
  const metadata = {
    product,
    product_details: productDetails,
    attachments: attachments.map(({ name, type, size }) => ({ name, type, size })),
    userPriority,
  };
  return `${description.trim()}${TICKET_METADATA_MARKER}${JSON.stringify(metadata)}`;
}

function decodeTicketDescription(description = '') {
  const markerIndex = description.lastIndexOf(TICKET_METADATA_MARKER);
  if (markerIndex < 0) return { description, product: null, attachments: [] };

  try {
    const metadata = JSON.parse(description.slice(markerIndex + TICKET_METADATA_MARKER.length));
    return {
      description: description.slice(0, markerIndex),
      product: typeof metadata.product === 'string' ? metadata.product : null,
      product_details: metadata.product_details && typeof metadata.product_details === 'object'
        ? metadata.product_details
        : null,
      attachments: Array.isArray(metadata.attachments) ? metadata.attachments : [],
      userPriority: priorities.includes(metadata.userPriority) ? metadata.userPriority : null,
    };
  } catch (error) {
    console.error('Invalid ticket evidence metadata:', error);
    return { description, product: null, product_details: null, attachments: [], userPriority: null };
  }
}

function enrichOfflineTicket(ticket, attachments = ticket.attachments || []) {
  const creator = userStore.findUserById(ticket.creator_id);
  return {
    ...ticket,
    ...decodeTicketDescription(ticket.description),
    attachments,
    creator: creator ? {
      user_id: creator.user_id,
      full_name: creator.full_name,
      email: creator.email,
      avatar_url: creator.avatar_url || null,
    } : null,
    customer: creator ? {
      user_id: creator.user_id,
      full_name: creator.full_name,
      email: creator.email,
      avatar_url: creator.avatar_url || null,
    } : null,
    assignee: null,
    category: null,
    evidence: attachments,
  };
}

async function getCombinedTickets(req) {
  const { status, priority, search, page = 1, limit = 10, sort = 'created_at', order = 'DESC' } = req.query;
  const categoryValue = req.query.category_id || req.query.category;
  const assigneeValue = req.query.assignee_id || req.query.assigned_to;
  const pageNumber = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const categories = await ticketStore.listCategories();
  const localTickets = await ticketStore.listTickets();
  const legacyLocalTickets = await listOfflineTickets();
  const byId = new Map();
  [...localTickets, ...legacyLocalTickets].forEach(ticket => byId.set(String(ticket.ticket_id), ticket));

  if (!userStore.findUserById(req.user.user_id)) {
    try {
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase
          .from('tickets')
          .select('ticket_id, title, description, status, priority, creator_id, assignee_id, category_id, created_at, updated_at')
          .range(offset, offset + 999);
        if (error) throw error;
        (data || []).forEach(ticket => {
          if (!byId.has(String(ticket.ticket_id))) byId.set(String(ticket.ticket_id), ticket);
        });
        if (!data || data.length < 1000) break;
      }
    } catch (error) {
      console.error('Unable to load Supabase tickets; returning locally stored tickets:', error.message);
    }
  }

  if (priority && !priorities.includes(priority)) {
    throw new Error('Invalid ticket priority filter.');
  }
  const priorityMap = await getTicketPriorities([...byId.keys()]);
  let tickets = [...byId.values()].map(ticket => ({
    ...ticket,
    priority: priorityMap.get(String(ticket.ticket_id))
      || decodeTicketDescription(ticket.description).userPriority
      || ticket.priority,
  }));
  if (req.user.role === 'customer') {
    tickets = tickets.filter(ticket => String(ticket.creator_id) === String(req.user.user_id));
  }
  if (status) tickets = tickets.filter(ticket => ticket.status === status);
  if (priority) tickets = tickets.filter(ticket => ticket.priority === priority);
  if (search) {
    const query = String(search).toLowerCase();
    tickets = tickets.filter(ticket => `${ticket.title} ${ticket.description}`.toLowerCase().includes(query));
  }
  if (categoryValue) {
    const category = categories.find(item => (
      String(item.category_id) === String(categoryValue)
      || item.name.toLowerCase() === String(categoryValue).toLowerCase()
    ));
    tickets = tickets.filter(ticket => (
      String(ticket.category_id) === String(categoryValue)
      || (category && String(ticket.category_id) === String(category.category_id))
    ));
  }
  if (assigneeValue) {
    tickets = tickets.filter(ticket => assigneeValue === 'unassigned'
      ? !ticket.assignee_id
      : String(ticket.assignee_id) === String(assigneeValue === 'me' ? req.user.user_id : assigneeValue));
  }
  const sortColumn = ['created_at', 'updated_at', 'priority', 'status', 'title'].includes(sort)
    ? sort
    : 'created_at';
  const direction = String(order).toUpperCase() === 'ASC' ? 1 : -1;
  if (sortColumn === 'priority') {
    const rank = new Map(priorities.map((item, index) => [item, index]));
    tickets.sort((left, right) => ((rank.get(left.priority) ?? 0) - (rank.get(right.priority) ?? 0)) * direction);
  } else {
    tickets.sort((left, right) => String(left[sortColumn] || '')
      .localeCompare(String(right[sortColumn] || '')) * direction);
  }
  const total = tickets.length;
  const pageTickets = tickets.slice((pageNumber - 1) * pageSize, pageNumber * pageSize);
  const data = await Promise.all(pageTickets.map(ticket => enrichStoredTicket(ticket, false)));
  return {
    success: true,
    data,
    pagination: {
      total,
      page: pageNumber,
      limit: pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

async function resolveCategoryId(value) {
  if (value === undefined || value === null || value === '') return null;
  const categories = await ticketStore.listCategories();
  const category = categories.find(item => (
    String(item.category_id) === String(value)
    || item.name.toLowerCase() === String(value).trim().toLowerCase()
  ));
  return category?.category_id || null;
}

async function getDefaultCategoryId() {
  const categories = await ticketStore.listCategories();
  if (!categories.length) throw new Error('No local ticket categories are configured.');
  return categories[0].category_id;
}

async function enrichStoredTicket(ticket, includeFullEvidence = true) {
  const [priorityMap, evidence, categories] = await Promise.all([
    getTicketPriorities([ticket.ticket_id]),
    readTicketEvidenceRecord(ticket.ticket_id),
    ticketStore.listCategories(),
  ]);
  const creator = userStore.findUserById(ticket.creator_id);
  const assignee = ticket.assignee_id ? userStore.findUserById(ticket.assignee_id) : null;
  const decoded = decodeTicketDescription(ticket.description);
  const category = categories.find(item => String(item.category_id) === String(ticket.category_id)) || null;
  const attachments = evidence?.attachments || decoded.attachments || [];
  return {
    ...ticket,
    ...decoded,
    priority: priorityMap.get(String(ticket.ticket_id)) || evidence?.userPriority || decoded.userPriority || ticket.priority,
    attachments: includeFullEvidence ? attachments : attachments.map(file => (
      file && typeof file === 'object'
        ? { name: file.name, type: file.type, size: file.size }
        : {}
    )),
    creator: creator ? {
      user_id: creator.user_id,
      full_name: creator.full_name,
      email: creator.email,
      role: creator.role,
      avatar_url: creator.avatar_url || null,
    } : null,
    customer: creator ? {
      user_id: creator.user_id,
      full_name: creator.full_name,
      email: creator.email,
      role: creator.role,
      avatar_url: creator.avatar_url || null,
    } : null,
    assignee: assignee ? {
      user_id: assignee.user_id,
      full_name: assignee.full_name,
      email: assignee.email,
      role: assignee.role,
      avatar_url: assignee.avatar_url || null,
    } : null,
    category,
    evidence: attachments,
  };
}

async function addTicketRelations(tickets, includeEvidence = true) {
  if (tickets.length === 0) return [];
  const userIds = [...new Set(tickets.flatMap(ticket => [ticket.creator_id, ticket.assignee_id]).filter(Boolean))];
  const categoryIds = [...new Set(tickets.map(ticket => ticket.category_id).filter(Boolean))];
  const legacyPriorities = tickets.flatMap(ticket => {
    const priority = decodeTicketDescription(ticket.description).userPriority;
    return priority ? [[ticket.ticket_id, priority]] : [];
  });
  await setTicketPriorities(legacyPriorities);
  const storedPriorities = await getTicketPriorities(tickets.map(ticket => ticket.ticket_id));

  let [usersResult, categoriesResult] = await Promise.all([
    userIds.length
      ? supabase.from('users').select('user_id, full_name, email, avatar_url').in('user_id', userIds)
      : { data: [], error: null },
    categoryIds.length
      ? supabase.from('categories').select('category_id, name, description').in('category_id', categoryIds)
      : { data: [], error: null },
  ]);
  if (usersResult.error && (usersResult.error.code === '42703' || usersResult.error.code === 'PGRST204')) {
    usersResult = await supabase
      .from('users')
      .select('user_id, full_name, email')
      .in('user_id', userIds);
    if (usersResult.data) usersResult.data = usersResult.data.map(user => ({ ...user, avatar_url: null }));
  }
  if (usersResult.error) throw usersResult.error;
  if (categoriesResult.error) throw categoriesResult.error;

  const usersById = new Map(usersResult.data.map(user => [String(user.user_id), user]));
  const categoriesById = new Map(categoriesResult.data.map(category => [String(category.category_id), category]));

  return Promise.all(tickets.map(async ticket => {
    const decoded = decodeTicketDescription(ticket.description);
    const evidence = includeEvidence
      ? await readTicketEvidenceRecord(ticket.ticket_id)
      : null;
    const storedAttachments = evidence?.attachments || decoded.attachments;
    return {
      ...ticket,
      ...decoded,
      priority: storedPriorities.get(String(ticket.ticket_id))
        || decoded.userPriority
        || evidence?.userPriority
        || ticket.priority,
      attachments: includeEvidence
        ? storedAttachments
        : storedAttachments.map(file => file && typeof file === 'object'
          ? { name: file.name, type: file.type, size: file.size }
          : {}),
      creator: usersById.get(String(ticket.creator_id)) || null,
      assignee: ticket.assignee_id ? usersById.get(String(ticket.assignee_id)) || null : null,
      category: ticket.category_id ? categoriesById.get(String(ticket.category_id)) || null : null,
    };
  }));
}

const getTickets = async (req, res) => {
  const priorityFilter = req.query.priority;
  if (priorityFilter && !priorities.includes(priorityFilter)) {
    return res.status(400).json({ success: false, message: 'Priority không hợp lệ.' });
  }
  try {
    const result = await getCombinedTickets(req);
    return res.json(result);
  } catch (error) {
    console.error('Unable to load combined ticket list:', error);
    return res.status(500).json({ success: false, message: 'Không thể tải danh sách ticket.' });
  }
};

const getTicketById = async (req, res) => {
  try {
    const storedTicket = await ticketStore.findTicket(req.params.id);
    if (storedTicket) {
      if (req.user.role === 'customer' && String(storedTicket.creator_id) !== String(req.user.user_id)) {
        return res.status(403).json({ success: false, message: 'Không có quyền xem ticket này.' });
      }
      return res.json({ success: true, data: await enrichStoredTicket(storedTicket, true) });
    }
    const localEvidence = await readTicketEvidenceRecord(req.params.id);
    if (localEvidence?.ticket) {
      if (req.user.role === 'customer' && String(localEvidence.ticket.creator_id) !== String(req.user.user_id)) {
        return res.status(403).json({ success: false, message: 'Không có quyền xem ticket này.' });
      }
      return res.json({
        success: true,
        message: 'Ticket được tải từ bản lưu cục bộ.',
        data: enrichOfflineTicket(localEvidence.ticket, localEvidence.attachments),
      });
    }
    const { data: ticket, error } = await supabase
      .from('tickets')
      .select('*')
      .eq('ticket_id', req.params.id)
      .maybeSingle();
    if (error) throw error;
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket không tồn tại.' });
    }
    if (req.user.role === 'customer' && String(ticket.creator_id) !== String(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Không có quyền xem ticket này.' });
    }

    const [enrichedTicket] = await addTicketRelations([ticket]);
    res.json({ success: true, data: enrichedTicket });
  } catch (err) {
    console.error('getTicketById error:', err);
    res.status(500).json({ success: false, message: 'Lỗi server.' });
  }
};

const createTicket = async (req, res) => {
  let localFallbackTicket = null;
  let attachments = [];
  try {
    const { title, description } = req.body;
    const product = typeof req.body.product === 'string' && req.body.product.trim()
      ? req.body.product.trim()
      : 'Sản phẩm / Vấn đề khác';
    const requestedPriority = String(req.body.priority || 'normal').toLowerCase();
    const priorityAliases = { medium: 'normal', standard: 'normal', urgent: 'urgent', critical: 'urgent' };
    const priority = priorities.includes(requestedPriority)
      ? requestedPriority
      : priorityAliases[requestedPriority] || 'normal';
    attachments = Array.isArray(req.body.attachments) ? req.body.attachments : [];
    const categoryValue = req.body.category_id || req.body.category || null;

    if (typeof title !== 'string' || title.trim().length < 5 || /^(.)\1+$/u.test(title.trim())) {
      return res.status(400).json({ success: false, message: 'Tiêu đề phải có ít nhất 5 ký tự và không được chỉ lặp một ký tự.' });
    }
    if (typeof description !== 'string' || (!attachments.length && description.trim().length < 10)) {
      return res.status(400).json({ success: false, message: 'Mô tả phải có ít nhất 10 ký tự, trừ khi đã đính kèm ảnh hoặc video minh chứng.' });
    }
    if (!priorities.includes(priority)) {
      return res.status(400).json({ success: false, message: 'Mức độ ưu tiên không hợp lệ. Hãy chọn Thấp, Bình thường, Cao hoặc Khẩn cấp.' });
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

    const productDetails = req.body.product_details && typeof req.body.product_details === 'object'
      ? req.body.product_details
      : null;
    const metadataDescription = encodeTicketDescription(description, product, productDetails, attachments, priority);
    if (Buffer.byteLength(metadataDescription, 'utf8') > 20000) {
      return res.status(400).json({ success: false, message: 'Thông tin sản phẩm hoặc danh sách minh chứng vượt quá giới hạn cho phép.' });
    }

    const now = new Date().toISOString();
    localFallbackTicket = {
      ticket_id: crypto.randomUUID(),
      title: title.trim(),
      description: metadataDescription,
      status: 'open',
      priority,
      creator_id: req.user.user_id,
      assignee_id: null,
      category_id: null,
      created_at: now,
      updated_at: now,
    };
    const categoryId = (await resolveCategoryId(categoryValue)) || await getDefaultCategoryId();
    localFallbackTicket.category_id = categoryId;
    const ticket = await ticketStore.createTicket(localFallbackTicket);
    try {
      await saveTicketEvidence(ticket.ticket_id, { attachments, userPriority: priority });
      await setTicketPriority(ticket.ticket_id, priority);
    } catch (evidenceError) {
      await ticketStore.deleteTicket(ticket.ticket_id);
      throw evidenceError;
    }

    res.status(201).json({
      success: true,
      message: 'Ticket đã được tạo thành công.',
      data: await enrichStoredTicket(ticket, true),
    });
  } catch (err) {
    console.error('createTicket error:', err);
    if (localFallbackTicket) {
      try {
        await saveOfflineTicket(localFallbackTicket, attachments);
        return res.status(200).json({
          success: true,
          message: 'Ticket đã được lưu cục bộ. Hệ thống sẽ đồng bộ khi dịch vụ dữ liệu hoạt động trở lại.',
          data: enrichOfflineTicket(localFallbackTicket, attachments),
        });
      } catch (fallbackError) {
        console.error('Unable to save ticket locally:', fallbackError);
        return res.status(503).json({
          success: false,
          message: 'Không thể lưu ticket vào cơ sở dữ liệu hoặc bộ nhớ cục bộ. Vui lòng thử lại.',
        });
      }
    }
    res.status(err.code === '23503' ? 400 : 503).json({
      success: false,
      message: err.code === '23503'
        ? 'Tài khoản hoặc danh mục không còn hợp lệ. Hãy tải lại trang và thử lại.'
        : 'Không thể lưu ticket vào hệ thống. Vui lòng kiểm tra kết nối và thử lại.',
    });
  }
};

const updateTicket = async (req, res) => {
  try {
    const { id: ticketId } = req.params;
    const { status, priority, title, description } = req.body;
    const assigneeId = req.body.assignee_id === undefined ? req.body.assigned_to : req.body.assignee_id;
    const categoryValue = req.body.category_id === undefined ? req.body.category : req.body.category_id;

    const storedTicket = await ticketStore.findTicket(ticketId);
    let ticket = storedTicket;
    if (!ticket) {
      const { data, error: getError } = await supabase
        .from('tickets')
        .select('*')
        .eq('ticket_id', ticketId)
        .maybeSingle();
      if (getError) throw getError;
      ticket = data;
    }
    if (!ticket) {
      return res.status(404).json({ success: false, message: 'Ticket không tồn tại.' });
    }
    if (req.user.role === 'customer') {
      return res.status(403).json({ success: false, message: 'Không có quyền cập nhật ticket.' });
    }

    const updates = {};
    if (status !== undefined) {
      if (!statuses.includes(status)) {
        return res.status(400).json({ success: false, message: 'Status không hợp lệ.' });
      }
      updates.status = status;
    }
    if (priority !== undefined) {
      if (!priorities.includes(priority)) {
        return res.status(400).json({ success: false, message: 'Priority không hợp lệ.' });
      }
      updates.priority = priority;
    }
    if (title !== undefined) {
      if (!title.trim()) return res.status(400).json({ success: false, message: 'Tiêu đề không được để trống.' });
      updates.title = title.trim();
    }
    if (description !== undefined) {
      if (!description.trim()) return res.status(400).json({ success: false, message: 'Mô tả không được để trống.' });
      const decoded = decodeTicketDescription(ticket.description);
      updates.description = encodeTicketDescription(
        description,
        decoded.product,
        decoded.product_details,
        decoded.attachments,
        priority === undefined ? decoded.userPriority || ticket.priority : priority,
      );
    } else if (priority !== undefined) {
      const decoded = decodeTicketDescription(ticket.description);
      updates.description = encodeTicketDescription(
        decoded.description,
        decoded.product,
        decoded.product_details,
        decoded.attachments,
        priority,
      );
    }
    if (assigneeId !== undefined) updates.assignee_id = assigneeId || null;
    if (assigneeId && !userStore.findUserById(assigneeId)) {
      return res.status(400).json({ success: false, message: 'Nhân viên được phân công không tồn tại.' });
    }
    if (categoryValue !== undefined) {
      const categoryId = await resolveCategoryId(categoryValue);
      if (!categoryId) {
        return res.status(400).json({ success: false, message: 'Danh mục không tồn tại.' });
      }
      updates.category_id = categoryId;
    }
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'Không có thay đổi nào.' });
    }

    updates.updated_at = new Date().toISOString();
    if (storedTicket) {
      const updatedTicket = await ticketStore.updateTicket(ticketId, updates);
      if (priority !== undefined) {
        await setTicketPriority(ticketId, priority);
      }
      return res.json({
        success: true,
        message: 'Ticket đã được cập nhật.',
        data: await enrichStoredTicket(updatedTicket, true),
      });
    }
    let { data: updatedTicket, error } = await supabase
      .from('tickets')
      .update(updates)
      .eq('ticket_id', ticketId)
      .select('*')
      .single();
    if (error && updates.priority && updates.priority !== 'urgent' && isPriorityEnumError(error)) {
      ({ data: updatedTicket, error } = await supabase
        .from('tickets')
        .update({ ...updates, priority: 'urgent' })
        .eq('ticket_id', ticketId)
        .select('*')
        .single());
    }
    if (error) throw error;

    if (priority !== undefined) {
      await setTicketPriority(ticketId, priority);
    }
    const [enrichedTicket] = await addTicketRelations([updatedTicket]);
    res.json({
      success: true,
      message: 'Ticket đã được cập nhật.',
      data: enrichedTicket,
    });
  } catch (err) {
    console.error('updateTicket error:', err);
    res.status(500).json({ success: false, message: 'Lỗi server.' });
  }
};

const deleteTicket = async (req, res) => {
  try {
    const ticketId = req.params.id;
    const storedTicket = await ticketStore.findTicket(ticketId);
    if (storedTicket) {
      if (req.user.role !== 'admin'
        && String(storedTicket.creator_id) !== String(req.user.user_id)) {
        return res.status(403).json({ success: false, message: 'Bạn chỉ có thể xóa ticket do mình tạo.' });
      }
      await ticketStore.deleteTicket(ticketId);
      await deleteTicketEvidence([ticketId]);
      await deleteTicketPriorities([ticketId]);
      return res.json({ success: true, message: 'Ticket đã được xóa.' });
    }
    const { data: existingTicket, error: lookupError } = await supabase
      .from('tickets')
      .select('ticket_id, creator_id')
      .eq('ticket_id', ticketId)
      .maybeSingle();
    if (lookupError) throw lookupError;
    if (!existingTicket) {
      return res.status(404).json({ success: false, message: 'Ticket không tồn tại.' });
    }
    if (req.user.role !== 'admin'
      && String(existingTicket.creator_id) !== String(req.user.user_id)) {
      return res.status(403).json({ success: false, message: 'Bạn chỉ có thể xóa ticket do mình tạo.' });
    }
    const { error: commentsError } = await supabase
      .from('comments')
      .delete()
      .eq('ticket_id', ticketId);
    if (commentsError) throw commentsError;
    const { data, error } = await supabase
      .from('tickets')
      .delete()
      .eq('ticket_id', ticketId)
      .select('ticket_id')
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      return res.status(404).json({ success: false, message: 'Ticket không tồn tại.' });
    }
    await deleteTicketEvidence([ticketId]);
    await deleteTicketPriorities([ticketId]);
    res.json({ success: true, message: 'Ticket đã được xóa.' });
  } catch (err) {
    console.error('deleteTicket error:', err);
    res.status(500).json({ success: false, message: 'Lỗi server.' });
  }
};

const cleanupTickets = async (req, res, completedOnly) => {
  try {
    if (userStore.findUserById(req.user.user_id)) {
      const localTickets = await ticketStore.listTickets();
      const targets = localTickets.filter(ticket => !completedOnly || ['resolved', 'closed'].includes(ticket.status));
      for (const ticket of targets) await ticketStore.deleteTicket(ticket.ticket_id);
      await deleteTicketEvidence(targets.map(ticket => ticket.ticket_id));
      await deleteTicketPriorities(targets.map(ticket => ticket.ticket_id));
      return res.json({
        success: true,
        message: completedOnly
          ? `Đã dọn dẹp ${targets.length} ticket đã hoàn thành.`
          : `Đã xóa ${targets.length} ticket cùng các bình luận liên quan.`,
        data: { deleted: targets.length },
      });
    }
    const ticketIds = [];
    for (let offset = 0; ; offset += 1000) {
      let lookupQuery = supabase
        .from('tickets')
        .select('ticket_id');
      if (completedOnly) lookupQuery = lookupQuery.in('status', ['resolved', 'closed']);
      const { data: tickets, error: lookupError } = await lookupQuery.range(offset, offset + 999);
      if (lookupError) throw lookupError;
      ticketIds.push(...(tickets || []).map(ticket => ticket.ticket_id));
      if (!tickets || tickets.length < 1000) break;
    }
    if (!ticketIds.length) {
      return res.json({
        success: true,
        message: completedOnly ? 'Không có ticket đã hoàn thành cần dọn dẹp.' : 'Không có ticket cần dọn dẹp.',
        data: { deleted: 0 },
      });
    }

    const deletedIds = [];
    for (let offset = 0; offset < ticketIds.length; offset += 100) {
      const ticketBatch = ticketIds.slice(offset, offset + 100);
      const { error: commentsError } = await supabase
        .from('comments')
        .delete()
        .in('ticket_id', ticketBatch);
      if (commentsError) throw commentsError;

      const { data: deletedTickets, error: deleteError } = await supabase
        .from('tickets')
        .delete()
        .in('ticket_id', ticketBatch)
        .select('ticket_id');
      if (deleteError) throw deleteError;
      deletedIds.push(...(deletedTickets || []).map(ticket => ticket.ticket_id));
    }
    await deleteTicketEvidence(deletedIds);
    await deleteTicketPriorities(deletedIds);
    res.json({
      success: true,
      message: completedOnly
        ? `Đã dọn dẹp ${deletedIds.length} ticket đã hoàn thành.`
        : `Đã xóa ${deletedIds.length} ticket cùng các bình luận liên quan.`,
      data: { deleted: deletedIds.length },
    });
  } catch (err) {
    console.error('cleanupTickets error:', err);
    res.status(500).json({
      success: false,
      message: completedOnly ? 'Không thể dọn dẹp ticket đã hoàn thành.' : 'Không thể dọn dẹp danh sách ticket.',
    });
  }
};

const cleanupCompletedTickets = (req, res) => cleanupTickets(req, res, true);
const cleanupAllTickets = (req, res) => cleanupTickets(req, res, false);

module.exports = {
  getTickets,
  getTicketById,
  createTicket,
  updateTicket,
  deleteTicket,
  cleanupCompletedTickets,
  cleanupAllTickets,
};
