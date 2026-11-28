const multiModelAI = require('./multiModelAI.service');
const TICKET_METADATA_MARKER = '\n\n[ZILLA_TICKET_METADATA]\n';
const COMMENT_METADATA_MARKER = '\n\n[ZILLA_COMMENT_METADATA]\n';

function getTicketContext(ticket) {
  const description = ticket.description || '';
  const markerIndex = description.lastIndexOf(TICKET_METADATA_MARKER);
  if (markerIndex < 0) return { description, evidenceContext: '' };

  try {
    const metadata = JSON.parse(description.slice(markerIndex + TICKET_METADATA_MARKER.length));
    const evidence = Array.isArray(metadata.attachments)
      ? metadata.attachments.map(file => `${file.name || 'Tệp đính kèm'} (${file.type || 'không rõ định dạng'})`).join(', ')
      : '';
    return {
      description: description.slice(0, markerIndex),
      evidenceContext: [
        metadata.product ? `Sản phẩm: ${metadata.product}` : '',
        evidence ? `Minh chứng đã gửi: ${evidence}` : '',
      ].filter(Boolean).join('\n'),
    };
  } catch (error) {
    console.error('Invalid ticket metadata for AI:', error);
    return { description, evidenceContext: '' };
  }
}

function getCommentText(content = '') {
  const markerIndex = content.lastIndexOf(COMMENT_METADATA_MARKER);
  if (markerIndex < 0) return content;
  try {
    const metadata = JSON.parse(content.slice(markerIndex + COMMENT_METADATA_MARKER.length));
    const evidence = Array.isArray(metadata.attachments)
      ? metadata.attachments.map(file => file.name || 'Tệp đính kèm').join(', ')
      : '';
    return `${content.slice(0, markerIndex)}${evidence ? ` [Đính kèm: ${evidence}]` : ''}`;
  } catch (error) {
    console.error('Invalid comment metadata for AI:', error);
    return content.slice(0, markerIndex);
  }
}

/**
 * Tóm tắt nội dung ticket và các comment
 * @param {Object} ticket - Thông tin ticket
 * @param {Array} comments - Danh sách comment
 * @returns {string} Bản tóm tắt
 */
async function summarizeTicket(ticket, comments, preferredModel = process.env.OPENAI_MODEL || 'gpt-4o') {
  const ticketContext = getTicketContext(ticket);
  const contextTicket = {
    ...ticket,
    description: `${ticketContext.description}\n${ticketContext.evidenceContext}`.trim(),
  };
  const contextComments = comments.map(comment => ({
    ...comment,
    content: getCommentText(comment.content),
  }));
  return multiModelAI.summarizeTicket(contextTicket, contextComments, preferredModel);
}

/**
 * Gợi ý các phản hồi cho agent dựa trên ticket
 * @param {Object} ticket - Thông tin ticket
 * @param {Array} comments - Danh sách comment
 * @returns {Array<string>} Mảng 3 gợi ý phản hồi
 */
async function suggestResponses(ticket, comments, preferredModel = process.env.OPENAI_MODEL || 'gpt-4o') {
  const ticketContext = getTicketContext(ticket);
  const contextTicket = {
    ...ticket,
    description: `${ticketContext.description}\n${ticketContext.evidenceContext}`.trim(),
  };
  const contextComments = comments.map(comment => ({
    ...comment,
    content: getCommentText(comment.content),
  }));
  return multiModelAI.suggestResponses(contextTicket, contextComments, preferredModel);
}

async function chat(messages, preferredModel, context) {
  const latest = messages.filter(message => message.role === 'user').at(-1)?.content || '';
  if (!multiModelAI.isRelevantToZillaGaming(latest, [...messages, context])) {
    return {
      result: multiModelAI.OUT_OF_SCOPE_RESPONSE,
      model: preferredModel || 'guardrail',
      modelName: 'ZillaGaming Domain Guardrail',
    };
  }
  return multiModelAI.chat(messages, preferredModel, context);
}

const getModelList = (...args) => multiModelAI.getModelList(...args);
const getModels = (...args) => multiModelAI.getModelList(...args);
const getModelStatuses = (...args) => multiModelAI.getModelList(...args);
const classifyTicket = (...args) => multiModelAI.classifyTicket(...args);
const diagnoseTicket = (...args) => multiModelAI.diagnoseTicket(...args);
const chatWithTicket = (...args) => chat(...args);
const suggestReply = (...args) => multiModelAI.suggestResponses(...args);

module.exports = {
  summarizeTicket,
  suggestResponses,
  chat,
  chatWithTicket,
  classifyTicket,
  diagnoseTicket,
  suggestReply,
  getModelList,
  getModels,
  getModelStatuses,
  isRelevantToZillaGaming: multiModelAI.isRelevantToZillaGaming,
  OUT_OF_SCOPE_RESPONSE: multiModelAI.OUT_OF_SCOPE_RESPONSE,
};
