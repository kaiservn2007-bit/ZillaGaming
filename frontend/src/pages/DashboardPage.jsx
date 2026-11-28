import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { statsAPI, ticketAPI } from '../api';
import useAuthStore from '../store/authStore';
import useUIStore from '../store/uiStore';
import { clearCachedTicketEvidence } from '../utils/ticketEvidence';
import { STATUS_LABELS, PRIORITY_LABELS, CATEGORY_LABELS, formatDateShort } from '../utils';
import { StatusBadge, PriorityBadge } from '../components/Badges';

const COLORS_STATUS = {
  open: '#3b82f6',
  in_progress: '#f59e0b',
  resolved: '#10b981',
  closed: '#6b7280',
};

const COLORS_PRIORITY = {
  low: '#10b981',
  normal: '#f59e0b',
  high: '#f97316',
  urgent: '#ef4444',
};

const COLORS_CAT = ['#6366f1', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b'];

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recentTickets, setRecentTickets] = useState([]);
  const { user, isAgentOrAdmin } = useAuthStore();
  const navigate = useNavigate();
  const toast = useUIStore();
  const canDeleteTicket = ticket => user?.role === 'admin'
    || String(ticket.creator_id) === String(user?.user_id);

  useEffect(() => {
    statsAPI.getDashboard()
      .then(res => setStats(res.data.data))
      .catch(console.error)
      .finally(() => setLoading(false));
    ticketAPI.getAll({ limit: 5, sort: 'created_at', order: 'DESC' })
      .then(res => setRecentTickets(res.data.data || []))
      .catch(error => {
        console.error('Không thể tải ticket gần đây:', error);
        toast.error('Không thể tải ticket gần đây', error.response?.data?.message || 'Vui lòng thử lại.');
      });
  }, []);

  async function cleanupAll() {
    if (!window.confirm('Xóa toàn bộ ticket cùng các bình luận liên quan? Thao tác này không thể hoàn tác.')) return;
    try {
      const response = await ticketAPI.cleanupAll();
      clearCachedTicketEvidence();
      toast.success('Đã dọn dẹp ticket', response.data.message);
      const refreshedStats = await statsAPI.getDashboard();
      setStats(refreshedStats.data.data);
      const refreshedTickets = await ticketAPI.getAll({ limit: 5, sort: 'created_at', order: 'DESC' });
      setRecentTickets(refreshedTickets.data.data || []);
    } catch (error) {
      toast.error('Không thể dọn dẹp ticket', error.response?.data?.message || 'Vui lòng thử lại.');
    }
  }

  async function deleteRecentTicket(ticket) {
    if (!window.confirm(`Xóa ticket "${ticket.title}" cùng toàn bộ bình luận?`)) return;
    try {
      await ticketAPI.delete(ticket.ticket_id);
      setRecentTickets(current => current.filter(item => item.ticket_id !== ticket.ticket_id));
      toast.success('Đã xóa ticket thành công');
      const refreshedStats = await statsAPI.getDashboard();
      setStats(refreshedStats.data.data);
    } catch (error) {
      toast.error('Không thể xóa ticket', error.response?.data?.message || 'Vui lòng thử lại.');
    }
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Đang tải dữ liệu...</p>
      </div>
    );
  }

  const q = stats?.quickStats || {};

  const statusChartData = (stats?.byStatus || []).map(s => ({
    name: STATUS_LABELS[s.status] || s.status,
    value: parseInt(s.count),
    color: COLORS_STATUS[s.status],
  }));

  const priorityChartData = (stats?.byPriority || []).map(p => ({
    name: PRIORITY_LABELS[p.priority] || p.priority,
    value: parseInt(p.count),
    color: COLORS_PRIORITY[p.priority],
  }));

  const categoryChartData = (stats?.byCategory || []).map(c => ({
    name: CATEGORY_LABELS[c.category] || c.category,
    value: parseInt(c.count),
  }));

  const trendData = (stats?.trend7Days || []).map(t => ({
    date: new Date(t.date).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
    'Ticket mới': parseInt(t.count),
  }));

  const statCards = [
    { label: 'Tổng ticket', value: q.total || 0, icon: '🎫', color: 'var(--brand-gradient)' },
    { label: 'Đang mở', value: q.open_count || 0, icon: '📭', color: 'linear-gradient(135deg, #3b82f6, #06b6d4)' },
    { label: 'Đang xử lý', value: q.in_progress_count || 0, icon: '⚙️', color: 'linear-gradient(135deg, #f59e0b, #f97316)' },
    { label: 'Đã giải quyết', value: q.resolved_count || 0, icon: '✅', color: 'linear-gradient(135deg, #10b981, #059669)' },
    { label: 'Đã đóng', value: q.closed_count || 0, icon: '🔒', color: 'linear-gradient(135deg, #6b7280, #4b5563)' },
    { label: 'Khẩn cấp (chờ)', value: q.critical_open || 0, icon: '🚨', color: 'linear-gradient(135deg, #ef4444, #dc2626)' },
  ];

  return (
    <div className="page-wrapper">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1>📊 Dashboard</h1>
          <p style={{ marginTop: 4 }}>
            Xin chào, <strong style={{ color: 'var(--text-primary)' }}>{user?.full_name}</strong>!
            Đây là tổng quan hệ thống hỗ trợ.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="btn btn-primary"
            onClick={() => navigate('/tickets/new')}
            id="btn-create-ticket-dashboard"
          >
            ➕ Tạo ticket mới
          </button>
        </div>
      </div>

      <section className="card mb-6">
        <div className="card-header flex flex-wrap items-center justify-between gap-2">
          <h3 className="card-title">🎫 Ticket gần đây</h3>
          <div className="flex flex-wrap gap-2">
            {user?.role === 'admin' && (
              <button className="btn btn-secondary btn-sm" onClick={cleanupAll}>
                🧹 Xóa tất cả Ticket
              </button>
            )}
            <button className="btn btn-secondary btn-sm" onClick={() => navigate('/tickets')}>
              Xem tất cả
            </button>
          </div>
        </div>
        {recentTickets.length === 0 ? (
          <p className="py-5 text-center text-sm text-gray-500">Chưa có ticket nào.</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Ưu tiên</th>
                  <th>Trạng thái</th>
                  <th>Ngày tạo</th>
                  {recentTickets.some(canDeleteTicket) && <th className="text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody>
                {recentTickets.map(ticket => (
                  <tr key={ticket.ticket_id}>
                    <td>
                      <button
                        type="button"
                        className="text-left text-[#00ff88] hover:underline"
                        onClick={() => navigate(`/tickets/${ticket.ticket_id}`, { state: { ticket } })}
                      >
                        #{String(ticket.ticket_id).slice(0, 8)} · {ticket.title}
                      </button>
                    </td>
                    <td><PriorityBadge priority={ticket.priority} /></td>
                    <td><StatusBadge status={ticket.status} /></td>
                    <td>{formatDateShort(ticket.created_at)}</td>
                    {canDeleteTicket(ticket) && (
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => deleteRecentTicket(ticket)}
                          aria-label={`Xóa ticket ${ticket.title}`}
                        >
                          🗑️ Xóa
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Critical Alert */}
      {parseInt(q.critical_open) > 0 && (
        <div
          style={{
            background: 'rgba(239,68,68,0.08)',
            border: '1px solid rgba(239,68,68,0.3)',
            borderRadius: 'var(--radius-md)',
            padding: '14px 20px',
            marginBottom: 24,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span style={{ fontSize: '1.5rem' }}>🚨</span>
          <div>
            <strong style={{ color: '#f87171' }}>
              {q.critical_open} ticket khẩn cấp đang chờ xử lý!
            </strong>
            <p style={{ fontSize: '0.875rem', marginTop: 2 }}>
              Vui lòng kiểm tra và xử lý ngay.
            </p>
          </div>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => navigate('/tickets?priority=urgent&status=open')}
            style={{ marginLeft: 'auto' }}
          >
            Xem ngay →
          </button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="stats-grid mb-6">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="stat-card"
            style={{ '--stat-color': card.color }}
          >
            <div className="stat-icon">{card.icon}</div>
            <div className="stat-value">{card.value}</div>
            <div className="stat-label">{card.label}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="charts-grid mb-6">
        {/* Trend Chart */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">📈 Ticket 7 ngày qua</h3>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={trendData}>
              <defs>
                <linearGradient id="colorTickets" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: '#1a2235', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#f1f5f9' }}
              />
              <Area type="monotone" dataKey="Ticket mới" stroke="#6366f1" strokeWidth={2} fill="url(#colorTickets)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Status Pie Chart */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">🍰 Trạng thái ticket</h3>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={statusChartData}
                cx="50%"
                cy="50%"
                outerRadius={80}
                dataKey="value"
                label={({ name, value }) => `${name}: ${value}`}
                labelLine={false}
              >
                {statusChartData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: '#1a2235', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#f1f5f9' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Priority Bar Chart */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">⚡ Phân bổ độ ưu tiên</h3>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={priorityChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip
                contentStyle={{ background: '#1a2235', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#f1f5f9' }}
              />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {priorityChartData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Category Bar */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">🏷️ Phân bổ danh mục</h3>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={categoryChartData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
              <Tooltip
                contentStyle={{ background: '#1a2235', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, color: '#f1f5f9' }}
              />
              <Bar dataKey="value" fill="#6366f1" radius={[0, 6, 6, 0]}>
                {categoryChartData.map((_, index) => (
                  <Cell key={index} fill={COLORS_CAT[index % COLORS_CAT.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Agent Performance (Admin only) */}
      {isAgentOrAdmin() && stats?.agentPerformance?.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">👥 Hiệu suất nhân viên</h3>
          </div>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Nhân viên</th>
                  <th>Email</th>
                  <th>Tổng được giao</th>
                  <th>Đã giải quyết</th>
                  <th>Tỉ lệ</th>
                </tr>
              </thead>
              <tbody>
                {stats.agentPerformance.map((agent, i) => {
                  const rate = agent.total_assigned > 0
                    ? Math.round((agent.resolved / agent.total_assigned) * 100)
                    : 0;
                  return (
                    <tr key={i}>
                      <td style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{agent.full_name}</td>
                      <td>{agent.email}</td>
                      <td style={{ color: 'var(--text-primary)' }}>{agent.total_assigned}</td>
                      <td style={{ color: '#10b981' }}>{agent.resolved}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div
                            style={{
                              height: 6,
                              width: 80,
                              background: 'rgba(255,255,255,0.1)',
                              borderRadius: 3,
                              overflow: 'hidden'
                            }}
                          >
                            <div
                              style={{
                                height: '100%',
                                width: `${rate}%`,
                                background: rate > 70 ? '#10b981' : rate > 40 ? '#f59e0b' : '#ef4444',
                                borderRadius: 3,
                                transition: 'width 0.5s ease'
                              }}
                            />
                          </div>
                          <span style={{ color: 'var(--text-primary)', fontSize: '0.875rem' }}>{rate}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
