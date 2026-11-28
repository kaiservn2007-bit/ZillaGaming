import { STATUS_LABELS, PRIORITY_LABELS, CATEGORY_LABELS } from '../utils';

export function StatusBadge({ status }) {
  return (
    <span className={`badge badge-${status}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const icons = { low: '●', normal: '●', high: '●', urgent: '●' };
  return (
    <span className={`badge badge-${priority}`}>
      <span>{icons[priority]}</span>
      {PRIORITY_LABELS[priority] || priority}
    </span>
  );
}

export function CategoryBadge({ category }) {
  const categoryName = typeof category === 'object' ? category?.name : category;
  const icons = {
    technical: '🔧', billing: '💳', general: '💬',
    feature_request: '✨', bug_report: '🐛'
  };
  return (
    <span className="badge" style={{ background: 'rgba(99,102,241,0.12)', color: '#818cf8' }}>
      {icons[categoryName] || '🏷️'} {CATEGORY_LABELS[categoryName] || categoryName || 'Chưa phân loại'}
    </span>
  );
}

export function RoleBadge({ role }) {
  const styles = {
    admin: { background: 'rgba(239,68,68,0.12)', color: '#f87171' },
    agent: { background: 'rgba(99,102,241,0.12)', color: '#818cf8' },
    customer: { background: 'rgba(16,185,129,0.12)', color: '#34d399' },
  };
  const labels = { admin: '👑 Admin', agent: '🛠️ Agent', customer: '👤 Khách hàng' };
  return (
    <span className="badge" style={styles[role] || {}}>
      {labels[role] || role}
    </span>
  );
}
