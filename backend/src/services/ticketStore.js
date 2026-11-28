const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const dataDirectory = path.resolve(__dirname, '../../data');
const files = {
  tickets: path.join(dataDirectory, 'tickets.json'),
  comments: path.join(dataDirectory, 'comments.json'),
  categories: path.join(dataDirectory, 'categories.json'),
};

const DEFAULT_CATEGORIES = [
  { name: 'Bảo hành phần cứng', description: 'Bảo hành, đổi mới và sửa chữa phần cứng.' },
  { name: 'Lỗi kỹ thuật & Driver', description: 'Sự cố thiết bị, phần mềm, driver và kết nối.' },
  { name: 'Đơn hàng & Vận chuyển', description: 'Tra cứu đơn hàng, giao nhận và vận chuyển.' },
  { name: 'Tài khoản & Thanh toán', description: 'Tài khoản, thanh toán, hóa đơn và hoàn tiền.' },
  { name: 'Tư vấn cấu hình', description: 'Tư vấn linh kiện, cấu hình máy và nâng cấp.' },
];

let writeQueue = Promise.resolve();
let initialization;

async function readCollection(collection) {
  try {
    const contents = await fs.readFile(files[collection], 'utf8');
    const records = JSON.parse(contents);
    if (!Array.isArray(records)) throw new Error(`${collection}.json must contain a JSON array.`);
    return records;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function persistCollection(collection, records) {
  await fs.mkdir(dataDirectory, { recursive: true });
  const tempPath = `${files[collection]}.${process.pid}.${crypto.randomUUID()}.tmp`;
  try {
    await fs.writeFile(tempPath, `${JSON.stringify(records, null, 2)}\n`, { flag: 'wx' });
    await fs.rename(tempPath, files[collection]);
  } catch (error) {
    try {
      await fs.unlink(tempPath);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') console.error('Unable to remove temporary ticket store file:', cleanupError);
    }
    throw error;
  }
}

function writeCollection(collection, records) {
  const task = writeQueue.catch(() => {}).then(() => persistCollection(collection, records));
  writeQueue = task;
  return task;
}

function modifyCollection(collection, modifier) {
  const task = writeQueue.catch(() => {}).then(async () => {
    const records = await readCollection(collection);
    const result = await modifier(records);
    if (result?.changed) await persistCollection(collection, records);
    return result?.value;
  });
  writeQueue = task;
  return task;
}

async function initialize() {
  if (!initialization) {
    initialization = (async () => {
      const categories = await readCollection('categories');
      if (categories.length === 0) {
        const now = new Date().toISOString();
        await writeCollection('categories', DEFAULT_CATEGORIES.map(category => ({
          category_id: crypto.randomUUID(),
          ...category,
          created_at: now,
        })));
      }
      await Promise.all([readCollection('tickets'), readCollection('comments')]);
    })().catch(error => {
      initialization = null;
      throw error;
    });
  }
  await initialization;
}

async function listTickets() {
  await initialize();
  return readCollection('tickets');
}

async function findTicket(ticketId) {
  const tickets = await listTickets();
  return tickets.find(ticket => String(ticket.ticket_id) === String(ticketId)) || null;
}

async function createTicket(ticket) {
  await initialize();
  return modifyCollection('tickets', tickets => {
    const created = { ticket_id: crypto.randomUUID(), ...ticket };
    tickets.push(created);
    return { changed: true, value: created };
  });
}

async function updateTicket(ticketId, updates) {
  await initialize();
  return modifyCollection('tickets', tickets => {
    const index = tickets.findIndex(ticket => String(ticket.ticket_id) === String(ticketId));
    if (index < 0) return { changed: false, value: null };
    tickets[index] = { ...tickets[index], ...updates };
    return { changed: true, value: tickets[index] };
  });
}

async function deleteTicket(ticketId) {
  const deleted = await modifyCollection('tickets', tickets => {
    const index = tickets.findIndex(ticket => String(ticket.ticket_id) === String(ticketId));
    if (index < 0) return { changed: false, value: null };
    const [ticket] = tickets.splice(index, 1);
    return { changed: true, value: ticket };
  });
  if (deleted) await deleteCommentsByTicket(ticketId);
  return deleted;
}

async function listCategories() {
  await initialize();
  return readCollection('categories');
}

async function createComment(comment) {
  await initialize();
  return modifyCollection('comments', comments => {
    const created = { comment_id: crypto.randomUUID(), ...comment };
    comments.push(created);
    return { changed: true, value: created };
  });
}

async function listComments(ticketId) {
  await initialize();
  return (await readCollection('comments'))
    .filter(comment => String(comment.ticket_id) === String(ticketId))
    .sort((left, right) => String(left.created_at).localeCompare(String(right.created_at)));
}

async function findComment(commentId) {
  await initialize();
  return (await readCollection('comments'))
    .find(comment => String(comment.comment_id) === String(commentId)) || null;
}

async function deleteComment(commentId) {
  await initialize();
  return modifyCollection('comments', comments => {
    const index = comments.findIndex(comment => String(comment.comment_id) === String(commentId));
    if (index < 0) return { changed: false, value: null };
    const [comment] = comments.splice(index, 1);
    return { changed: true, value: comment };
  });
}

async function deleteCommentsByTicket(ticketId) {
  await initialize();
  return modifyCollection('comments', comments => {
    const remaining = comments.filter(comment => String(comment.ticket_id) !== String(ticketId));
    const deleted = comments.length - remaining.length;
    if (deleted) comments.splice(0, comments.length, ...remaining);
    return { changed: deleted > 0, value: deleted };
  });
}

async function listAllComments() {
  await initialize();
  return readCollection('comments');
}

module.exports = {
  DEFAULT_CATEGORIES,
  listTickets,
  findTicket,
  createTicket,
  updateTicket,
  deleteTicket,
  listCategories,
  createComment,
  listComments,
  listAllComments,
  findComment,
  deleteComment,
  deleteCommentsByTicket,
};
