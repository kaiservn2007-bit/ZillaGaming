const STORAGE_PREFIX = 'ticket-evidence:';

export function cacheTicketEvidence(ticketId, attachments) {
  if (!attachments.length) return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${ticketId}`, JSON.stringify(attachments));
  } catch (error) {
    console.warn('Minh chứng đã được lưu trên máy chủ nhưng không thể lưu bản cache trên trình duyệt:', error);
  }
}

export function getCachedTicketEvidence(ticketId) {
  try {
    const value = localStorage.getItem(`${STORAGE_PREFIX}${ticketId}`);
    const attachments = value ? JSON.parse(value) : [];
    return Array.isArray(attachments) ? attachments : [];
  } catch (error) {
    console.warn('Không thể đọc bản cache minh chứng của ticket:', error);
    return [];
  }
}

export function removeCachedTicketEvidence(ticketId) {
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${ticketId}`);
  } catch (error) {
    console.warn('Không thể xóa bản cache minh chứng của ticket:', error);
  }
}

export function clearCachedTicketEvidence() {
  try {
    Object.keys(localStorage)
      .filter(key => key.startsWith(STORAGE_PREFIX))
      .forEach(key => localStorage.removeItem(key));
  } catch (error) {
    console.warn('Không thể xóa toàn bộ bản cache minh chứng ticket:', error);
  }
}
