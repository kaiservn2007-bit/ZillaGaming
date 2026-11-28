// Utility functions

export const STATUS_LABELS = {
  open: 'Mở',
  in_progress: 'Đang xử lý',
  resolved: 'Đã giải quyết',
  closed: 'Đã đóng',
};

export const PRIORITY_LABELS = {
  low: 'Thấp',
  normal: 'Trung bình',
  high: 'Cao',
  urgent: 'Khẩn cấp',
};

export const CATEGORY_LABELS = {
  technical: 'Kỹ thuật',
  billing: 'Thanh toán',
  general: 'Chung',
  feature_request: 'Tính năng mới',
  bug_report: 'Báo lỗi',
};

export const ROLE_LABELS = {
  admin: 'Quản trị viên',
  agent: 'Nhân viên',
  customer: 'Khách hàng',
};

export const PRIORITY_ICONS = {
  low: '🟢',
  normal: '🟡',
  high: '🟠',
  urgent: '🔴',
};

export const STATUS_ICONS = {
  open: '📭',
  in_progress: '⚙️',
  resolved: '✅',
  closed: '🔒',
};

export const CATEGORY_ICONS = {
  technical: '🔧',
  billing: '💳',
  general: '💬',
  feature_request: '✨',
  bug_report: '🐛',
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatDateShort = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now - date;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 7) return date.toLocaleDateString('vi-VN');
  if (days > 0) return `${days} ngày trước`;
  if (hours > 0) return `${hours} giờ trước`;
  if (minutes > 0) return `${minutes} phút trước`;
  return 'Vừa xong';
};

export const getInitials = (name) => {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const getPriorityColor = (priority) => {
  const colors = {
    low: '#10b981',
    normal: '#f59e0b',
    high: '#f97316',
    urgent: '#ef4444',
  };
  return colors[priority] || '#6b7280';
};
