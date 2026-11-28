import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ticketAPI } from '../api'
import useAuthStore from '../store/authStore'
import useUIStore from '../store/uiStore'
import zillaLogo from '../assets/zillaGaming-fotor-bg-remover.png'
import '../styles/shop.css'
import { AvatarImage } from '../components/MediaComponents'
import { clearCachedTicketEvidence, removeCachedTicketEvidence } from '../utils/ticketEvidence'

const STATUS_LABELS = {
  open: 'Mới',
  in_progress: 'Đang xử lý',
  resolved: 'Đã giải quyết',
  closed: 'Đã đóng',
}

const PRIORITY_LABELS = {
  low: 'Thấp',
  normal: 'Bình thường',
  high: 'Cao',
  urgent: 'Khẩn cấp',
}

function statusClass(status) {
  if (status === 'resolved' || status === 'closed') return 'border-[#00ff88]/30 bg-[#00ff88]/10 text-[#00ff88]'
  if (status === 'in_progress') return 'border-amber-400/30 bg-amber-400/10 text-amber-300'
  return 'border-rose-400/30 bg-rose-400/10 text-rose-300'
}

export default function AgentDashboard() {
  const { user } = useAuthStore()
  const showSuccess = useUIStore(state => state.success)
  const showError = useUIStore(state => state.error)
  const [tickets, setTickets] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)
  const canDeleteTicket = ticket => user?.role === 'admin'
    || String(ticket.creator_id) === String(user?.user_id)

  const loadTickets = useCallback(async () => {
    setLoading(true)
    try {
      const response = await ticketAPI.getAll({ limit: 100 })
      setTickets(response.data.data)
    } catch (error) {
      showError('Không thể tải ticket', error.response?.data?.message || 'Vui lòng thử lại sau')
    } finally {
      setLoading(false)
    }
  }, [showError])

  useEffect(() => {
    loadTickets()
  }, [loadTickets])

  const visibleTickets = useMemo(() => {
    const term = search.trim().toLowerCase()
    return tickets.filter(ticket => {
      const matchesStatus = statusFilter === 'all' || ticket.status === statusFilter
      const matchesSearch = !term || [
        ticket.ticket_id,
        ticket.title,
        ticket.creator?.full_name,
        ticket.creator?.email,
      ].some(value => String(value || '').toLowerCase().includes(term))
      return matchesStatus && matchesSearch
    })
  }, [tickets, search, statusFilter])

  async function updateTicket(ticket, changes) {
    setUpdatingId(ticket.ticket_id)
    try {
      const response = await ticketAPI.update(ticket.ticket_id, changes)
      const updatedTicket = response.data.data
      setTickets(current => current.map(item =>
        item.ticket_id === ticket.ticket_id ? { ...item, ...updatedTicket } : item
      ))
      showSuccess('Ticket đã được cập nhật')
    } catch (error) {
      showError('Không thể cập nhật ticket', error.response?.data?.message || 'Vui lòng thử lại sau')
    } finally {
      setUpdatingId(null)
    }
  }

  async function deleteTicket(ticket, event) {
    event.preventDefault()
    event.stopPropagation()
    if (!window.confirm(`Xóa ticket "${ticket.title}" cùng toàn bộ bình luận?`)) return
    setUpdatingId(ticket.ticket_id)
    try {
      await ticketAPI.delete(ticket.ticket_id)
      removeCachedTicketEvidence(ticket.ticket_id)
      setTickets(current => current.filter(item => item.ticket_id !== ticket.ticket_id))
      showSuccess('Đã xóa ticket thành công')
    } catch (error) {
      showError('Không thể xóa ticket', error.response?.data?.message || 'Vui lòng thử lại sau')
    } finally {
      setUpdatingId(null)
    }
  }

  async function cleanupAll() {
    if (!window.confirm('Xóa toàn bộ ticket cùng các bình luận liên quan? Thao tác này không thể hoàn tác.')) return
    try {
      const response = await ticketAPI.cleanupAll()
      clearCachedTicketEvidence()
      showSuccess('Đã dọn dẹp ticket', response.data.message)
      await loadTickets()
    } catch (error) {
      showError('Không thể dọn dẹp ticket', error.response?.data?.message || 'Vui lòng thử lại sau')
    }
  }

  const counts = {
    total: tickets.length,
    open: tickets.filter(ticket => ticket.status === 'open').length,
    inProgress: tickets.filter(ticket => ticket.status === 'in_progress').length,
    resolved: tickets.filter(ticket => ['resolved', 'closed'].includes(ticket.status)).length,
  }

  return (
    <div className="zilla-agent-page min-h-screen bg-[#0a0a0f] text-white">
      <header className="border-b border-white/[0.06] bg-[#0d0d14]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <img src={zillaLogo} alt="Zilla Gaming" className="h-12 w-12 object-contain" />
            <span className="font-bold uppercase tracking-wide">Zilla <span className="text-[#00ff88]">Agent Shop</span></span>
          </Link>
          <nav className="flex flex-wrap items-center gap-2 text-sm">
            <Link className="rounded-lg px-3 py-2 text-gray-300 hover:bg-white/5" to="/">Cửa hàng</Link>
            <Link className="rounded-lg px-3 py-2 text-gray-300 hover:bg-white/5" to="/dashboard">Dashboard thống kê</Link>
            <Link className="rounded-lg px-3 py-2 text-gray-300 hover:bg-white/5" to="/tickets">Danh sách ticket</Link>
            {user?.role === 'admin' && <Link className="rounded-lg px-3 py-2 text-gray-300 hover:bg-white/5" to="/users">Quản lý người dùng</Link>}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#00ff88]">Agent portal</p>
            <h1 className="text-2xl font-bold sm:text-3xl">Xử lý yêu cầu hỗ trợ</h1>
            <p className="mt-1 text-sm text-gray-500">Ticket được tải trực tiếp từ hệ thống hỗ trợ.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/tickets" className="rounded-xl border border-white/10 px-4 py-2 text-sm text-gray-300 hover:border-[#00ff88]/40 hover:text-[#00ff88]">
              Mở quản lý Ticket
            </Link>
          </div>
        </div>

        <section className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Tổng ticket', counts.total, 'text-white'],
            ['Ticket mới', counts.open, 'text-rose-300'],
            ['Đang xử lý', counts.inProgress, 'text-amber-300'],
            ['Đã giải quyết', counts.resolved, 'text-[#00ff88]'],
          ].map(([label, value, color]) => (
            <div key={label} className="rounded-2xl border border-white/[0.07] bg-[#111118] p-5">
              <p className="text-sm text-gray-500">{label}</p>
              <p className={`mt-2 text-3xl font-bold ${color}`}>{value}</p>
            </div>
          ))}
        </section>

        <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#111118]">
          <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-semibold">Danh sách Ticket</h2>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                aria-label="Tìm ticket"
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Tìm mã, tiêu đề, khách hàng..."
                className="rounded-lg border border-white/10 bg-[#0a0a0f] px-3 py-2 text-sm text-white outline-none focus:border-[#00ff88]/50"
              />
              <select
                aria-label="Lọc trạng thái"
                value={statusFilter}
                onChange={event => setStatusFilter(event.target.value)}
                className="rounded-lg border border-white/10 bg-[#0a0a0f] px-3 py-2 text-sm text-white outline-none focus:border-[#00ff88]/50"
              >
                <option value="all">Tất cả trạng thái</option>
                {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <button onClick={loadTickets} className="rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-300 hover:text-white">
                Làm mới
              </button>
              {canDeleteTicket(ticket) && (
                <button type="button" onClick={cleanupAll} className="rounded-lg border border-rose-400/20 px-3 py-2 text-sm text-rose-300 hover:border-rose-400/50">
                  🗑️ Xóa tất cả
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <p className="p-10 text-center text-sm text-gray-500">Đang tải ticket...</p>
          ) : visibleTickets.length === 0 ? (
            <p className="p-10 text-center text-sm text-gray-500">Không có ticket phù hợp.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-white/[0.025] text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Ticket</th>
                    <th className="px-4 py-3">Người gửi</th>
                    <th className="px-4 py-3">Danh mục</th>
                    <th className="px-4 py-3">Ưu tiên</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Phụ trách</th>
                    <th className="px-4 py-3">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTickets.map(ticket => (
                    <tr key={ticket.ticket_id} className="group border-t border-white/[0.05]">
                      <td className="px-4 py-4">
                        <Link to={`/tickets/${ticket.ticket_id}`} state={{ ticket }} className="font-mono text-xs text-[#00ff88] hover:underline">
                          #{String(ticket.ticket_id).slice(0, 8)}
                        </Link>
                        <p className="mt-1 max-w-xs truncate font-medium text-gray-200">{ticket.title}</p>
                        {ticket.product && <p className="mt-1 max-w-xs truncate text-xs text-gray-500">{ticket.product}</p>}
                        {ticket.attachments?.length > 0 && <span className="mt-1 inline-block text-xs text-[#00d4ff]">📎 {ticket.attachments.length} minh chứng</span>}
                      </td>
                      <td className="px-4 py-4 text-gray-300">
                        <span className="inline-flex items-center gap-2">
                          <span className="h-7 w-7 overflow-hidden rounded-full">
                            <AvatarImage avatar={ticket.creator?.avatar_url} name={ticket.creator?.full_name} />
                          </span>
                          {ticket.creator?.full_name || 'Không xác định'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-gray-400">{ticket.category?.name || '—'}</td>
                      <td className="px-4 py-4">
                        <span className={ticket.priority === 'urgent' ? 'font-semibold text-rose-300' : 'text-gray-400'}>
                          {PRIORITY_LABELS[ticket.priority] || ticket.priority}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className={`rounded-full border px-2.5 py-1 text-xs ${statusClass(ticket.status)}`}>
                          {STATUS_LABELS[ticket.status] || ticket.status}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-gray-400">{ticket.assignee?.full_name || 'Chưa phân công'}</td>
                      <td className="px-4 py-4">
                        <select
                          aria-label={`Cập nhật trạng thái ticket ${ticket.ticket_id}`}
                          value={ticket.status}
                          disabled={updatingId === ticket.ticket_id}
                          onChange={event => updateTicket(ticket, { status: event.target.value })}
                          className="rounded-lg border border-white/10 bg-[#0a0a0f] px-2 py-1.5 text-xs text-gray-200 disabled:opacity-50"
                        >
                          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                        {!ticket.assignee_id && (
                          <button
                            type="button"
                            disabled={!user?.user_id || updatingId === ticket.ticket_id}
                            onClick={() => updateTicket(ticket, { assignee_id: user.user_id })}
                            className="ml-2 rounded-lg border border-[#00ff88]/25 px-2 py-1.5 text-xs text-[#00ff88] hover:bg-[#00ff88]/10 disabled:opacity-50"
                          >
                            Nhận xử lý
                          </button>
                        )}
                        {user?.role === 'admin' && (
                          <button
                            type="button"
                            disabled={updatingId === ticket.ticket_id}
                            onClick={event => deleteTicket(ticket, event)}
                            aria-label={`Xóa ticket ${ticket.title}`}
                            title="Xóa ticket"
                            className="ml-2 rounded-lg border border-rose-400/30 px-2 py-1.5 text-xs font-semibold text-rose-300 transition hover:border-rose-400/60 hover:bg-rose-500/10"
                          >
                            🗑️ Xóa
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
