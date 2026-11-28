import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { categoryAPI, ticketAPI } from '../api';
import { StatusBadge, PriorityBadge, CategoryBadge } from '../components/Badges';
import { formatDateShort, getPriorityColor } from '../utils';
import { AvatarImage } from '../components/MediaComponents';
import useAuthStore from '../store/authStore';
import useUIStore from '../store/uiStore';
import { clearCachedTicketEvidence, removeCachedTicketEvidence } from '../utils/ticketEvidence';

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'open', label: '📭 Mở' },
  { value: 'in_progress', label: '⚙️ Đang xử lý' },
  { value: 'resolved', label: '✅ Đã giải quyết' },
  { value: 'closed', label: '🔒 Đã đóng' },
];

const PRIORITY_OPTIONS = [
  { value: '', label: 'Tất cả ưu tiên' },
  { value: 'urgent', label: '🔴 Khẩn cấp' },
  { value: 'high', label: '🟠 Cao' },
  { value: 'normal', label: '🟡 Trung bình' },
  { value: 'low', label: '🟢 Thấp' },
];

export default function TicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const user = useAuthStore(state => state.user);
  const canDeleteTicket = ticket => user?.role === 'admin'
    || String(ticket.creator_id) === String(user?.user_id);
  const toast = useUIStore();
  useEffect(() => {
    categoryAPI.getAll()
      .then(response => setCategories(response.data.data || []))
      .catch(error => console.error('Không thể tải danh mục:', error));
  }, []);
  const [filters, setFilters] = useState({
    status: searchParams.get('status') || '',
    priority: searchParams.get('priority') || '',
    category_id: searchParams.get('category_id') || searchParams.get('category') || '',
    assignee_id: searchParams.get('assignee_id') || '',
    search: searchParams.get('search') || '',
    page: parseInt(searchParams.get('page')) || 1,
  });

  useEffect(() => {
    setFilters(prev => ({
      ...prev,
      status: searchParams.get('status') || '',
      priority: searchParams.get('priority') || '',
      category_id: searchParams.get('category_id') || searchParams.get('category') || '',
      assignee_id: searchParams.get('assignee_id') || '',
      search: searchParams.get('search') || '',
      page: parseInt(searchParams.get('page'), 10) || 1,
    }));
  }, [searchParams]);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    try {
      const params = { ...filters, limit: 12 };
      Object.keys(params).forEach(k => !params[k] && delete params[k]);
      const res = await ticketAPI.getAll(params);
      setTickets(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const handleFilterChange = (key, value) => {
    const newFilters = { ...filters, [key]: value, page: 1 };
    setFilters(newFilters);
    const newParams = {};
    Object.keys(newFilters).forEach(k => newFilters[k] && (newParams[k] = newFilters[k]));
    setSearchParams(newParams);
  };

  const handlePageChange = (page) => {
    const newFilters = { ...filters, page };
    setFilters(newFilters);
    const newParams = {};
    Object.keys(newFilters).forEach(key => newFilters[key] && (newParams[key] = newFilters[key]));
    setSearchParams(newParams);
  };

  const clearFilters = () => {
    setFilters({ status: '', priority: '', category_id: '', assignee_id: '', search: '', page: 1 });
    setSearchParams({});
  };

  async function deleteTicket(ticket, event) {
    event.preventDefault();
    event.stopPropagation();
    if (!window.confirm(`Xóa ticket "${ticket.title}" cùng toàn bộ bình luận?`)) return;
    try {
      await ticketAPI.delete(ticket.ticket_id);
      removeCachedTicketEvidence(ticket.ticket_id);
      setTickets(current => current.filter(item => item.ticket_id !== ticket.ticket_id));
      setPagination(current => ({ ...current, total: Math.max(0, (current.total || 0) - 1) }));
      toast.success('Đã xóa ticket thành công');
    } catch (error) {
      toast.error('Không thể xóa ticket', error.response?.data?.message || 'Vui lòng thử lại.');
    }
  }

  async function cleanupAll() {
    if (!window.confirm('Xóa toàn bộ ticket cùng các bình luận liên quan? Thao tác này không thể hoàn tác.')) return;
    try {
      const response = await ticketAPI.cleanupAll();
      clearCachedTicketEvidence();
      toast.success('Đã dọn dẹp ticket', response.data.message);
      await fetchTickets();
    } catch (error) {
      toast.error('Không thể dọn dẹp ticket', error.response?.data?.message || 'Vui lòng thử lại.');
    }
  }

  const hasFilters = filters.status || filters.priority || filters.category_id || filters.assignee_id || filters.search;

  return (
    <div className="page-wrapper">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1>🎫 Danh sách Ticket</h1>
          <p style={{ marginTop: 4 }}>
            {pagination.total !== undefined && (
              <span>Tìm thấy <strong style={{ color: 'var(--text-primary)' }}>{pagination.total}</strong> ticket</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user?.role === 'admin' && (
            <button className="btn btn-secondary" onClick={cleanupAll}>
              🗑️ Xóa tất cả
            </button>
          )}
          <button
            className="btn btn-primary"
            onClick={() => navigate('/tickets/new')}
            id="btn-create-ticket"
          >
            ➕ Tạo ticket mới
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-6">
        <div className="filters-bar">
          {/* Search */}
          <div className="search-input-wrapper">
            <span className="search-input-icon">🔍</span>
            <input
              id="search-tickets"
              className="form-control"
              type="text"
              placeholder="Tìm kiếm tiêu đề, mô tả..."
              value={filters.search}
              onChange={e => handleFilterChange('search', e.target.value)}
            />
          </div>

          {/* Status Filter */}
          <select
            id="filter-status"
            className="form-control"
            style={{ width: 'auto' }}
            value={filters.status}
            onChange={e => handleFilterChange('status', e.target.value)}
          >
            {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>

          {/* Priority Filter */}
          <select
            id="filter-priority"
            className="form-control"
            style={{ width: 'auto' }}
            value={filters.priority}
            onChange={e => handleFilterChange('priority', e.target.value)}
          >
            {PRIORITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>

          {/* Category Filter */}
          <select
            id="filter-category"
            className="form-control"
            style={{ width: 'auto' }}
            value={filters.category_id}
            onChange={e => handleFilterChange('category_id', e.target.value)}
          >
            <option value="">Tất cả danh mục</option>
            {categories.map(category => <option key={category.category_id} value={category.category_id}>{category.name}</option>)}
          </select>

          {hasFilters && (
            <button className="btn btn-secondary btn-sm" onClick={clearFilters} id="btn-clear-filters">
              ✕ Xóa bộ lọc
            </button>
          )}
        </div>
      </div>

      {/* Ticket List */}
      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Đang tải ticket...</p>
        </div>
      ) : tickets.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🎫</div>
          <div className="empty-state-title">Không có ticket nào</div>
          <div className="empty-state-desc">
            {hasFilters ? 'Thử thay đổi bộ lọc để tìm ticket khác' : 'Chưa có ticket nào được tạo'}
          </div>
          {!hasFilters && (
            <button className="btn btn-primary mt-4" onClick={() => navigate('/tickets/new')}>
              ➕ Tạo ticket đầu tiên
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gap: 12,
          }}
        >
          {tickets.map((ticket) => (
            <div
              key={ticket.ticket_id}
              className="ticket-card group relative"
              onClick={() => navigate(`/tickets/${ticket.ticket_id}`, { state: { ticket } })}
              id={`ticket-${ticket.ticket_id}`}
              style={{ '--priority-color': getPriorityColor(ticket.priority) }}
            >
              <div className="ticket-card-header">
                <div style={{ flex: 1 }}>
                  <div className="ticket-number" style={{ marginBottom: 4 }}>
                    #{String(ticket.ticket_id).slice(0, 8)}
                  </div>
                  <div className="ticket-title">{ticket.title}</div>
                </div>
                <div className="ticket-badges" style={{ flexShrink: 0, alignItems: 'center', gap: 8 }}>
                  <StatusBadge status={ticket.status} />
                  <PriorityBadge priority={ticket.priority} />
                  {canDeleteTicket(ticket) && (
                    <button
                      type="button"
                      aria-label={`Xóa ticket ${ticket.title}`}
                      title="Xóa ticket"
                      onClick={event => deleteTicket(ticket, event)}
                      className="rounded-lg border border-rose-400/30 bg-[#111118]/95 px-2.5 py-1.5 text-sm font-semibold text-rose-300 transition hover:border-rose-400/60 hover:bg-rose-500/20"
                    >
                      🗑️ Xóa
                    </button>
                  )}
                </div>
              </div>

              <div className="ticket-meta">
                <span className="ticket-meta-item">
                  <CategoryBadge category={ticket.category} />
                </span>
                <span className="ticket-meta-item">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-6 w-6 overflow-hidden rounded-full">
                      <AvatarImage avatar={ticket.creator?.avatar_url} name={ticket.creator?.full_name} />
                    </span>
                    {ticket.creator?.full_name || 'Người tạo không xác định'}
                  </span>
                </span>
                {ticket.assignee?.full_name ? (
                  <span className="ticket-meta-item">
                    🛠️ {ticket.assignee.full_name}
                  </span>
                ) : (
                  <span className="ticket-meta-item" style={{ color: 'var(--priority-urgent)' }}>
                    ⚠️ Chưa phân công
                  </span>
                )}
                <span className="ticket-meta-item" style={{ marginLeft: 'auto' }}>
                  🕐 {formatDateShort(ticket.created_at)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="pagination">
          <div className="pagination-info">
            Trang {pagination.page} / {pagination.totalPages} ({pagination.total} ticket)
          </div>
          <div className="pagination-controls">
            <button
              className="page-btn"
              onClick={() => handlePageChange(filters.page - 1)}
              disabled={filters.page <= 1}
              id="btn-prev-page"
            >
              ←
            </button>
            {Array.from({ length: Math.min(pagination.totalPages, 5) }, (_, i) => {
              const page = i + 1;
              return (
                <button
                  key={page}
                  className={`page-btn ${filters.page === page ? 'active' : ''}`}
                  onClick={() => handlePageChange(page)}
                >
                  {page}
                </button>
              );
            })}
            <button
              className="page-btn"
              onClick={() => handlePageChange(filters.page + 1)}
              disabled={filters.page >= pagination.totalPages}
              id="btn-next-page"
            >
              →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
