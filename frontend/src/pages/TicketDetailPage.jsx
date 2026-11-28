import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ticketAPI } from '../api';
import { StatusBadge, PriorityBadge, CategoryBadge } from '../components/Badges';
import { AIPanel, CommentSection, TicketStatusUpdater } from '../components/TicketComponents';
import MultiModelTicketAssistant from '../components/MultiModelTicketAssistant';
import { formatDate, formatDateShort } from '../utils';
import useAuthStore from '../store/authStore';
import useUIStore from '../store/uiStore';
import { AvatarImage, MediaGallery } from '../components/MediaComponents';
import { getCachedTicketEvidence, removeCachedTicketEvidence } from '../utils/ticketEvidence';

function withCachedEvidence(ticket, ticketId) {
  const cachedAttachments = getCachedTicketEvidence(ticketId);
  const hasFullAttachments = ticket.attachments?.some(attachment => attachment.dataUrl);
  return {
    ...ticket,
    attachments: hasFullAttachments ? ticket.attachments : cachedAttachments.length
      ? cachedAttachments
      : ticket.attachments || [],
  };
}

export default function TicketDetailPage() {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const candidateTicket = location.state?.ticket || null;
  const routeTicket = candidateTicket
    && String(candidateTicket.ticket_id) === String(ticketId)
    ? candidateTicket
    : null;
  const [ticket, setTicket] = useState(() => routeTicket ? withCachedEvidence(routeTicket, ticketId) : null);
  const [loading, setLoading] = useState(!routeTicket);
  const [supportType, setSupportType] = useState('');
  const [supportForm, setSupportForm] = useState({
    branch: 'Showroom Quận 1',
    time: '',
    phone: '',
    address: '',
    note: '',
  });
  const [supportSubmitting, setSupportSubmitting] = useState(false);
  const { isAgentOrAdmin, user } = useAuthStore();
  const toast = useUIStore();

  const fetchTicket = async () => {
    try {
      const res = await ticketAPI.getById(ticketId);
      const ticketData = res.data.data;
      setTicket(withCachedEvidence(ticketData, ticketId));
    } catch (err) {
      if (!routeTicket) {
        toast.error('Lỗi', err.response?.data?.message || 'Không tìm thấy ticket');
        navigate('/tickets');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeTicket) {
      setTicket(withCachedEvidence(routeTicket, ticketId));
      setLoading(false);
    } else {
      setTicket(null);
      setLoading(true);
    }
    fetchTicket();
  }, [ticketId, location.state]);

  const handleTicketUpdate = (updatedTicket) => {
    setTicket(prev => ({ ...prev, ...updatedTicket }));
  };

  const handleDelete = async () => {
    if (!window.confirm('Bạn có chắc muốn xóa ticket này không?')) return;
    try {
      await ticketAPI.delete(ticket.ticket_id);
      removeCachedTicketEvidence(ticket.ticket_id);
      toast.success('Đã xóa ticket');
      navigate('/tickets');
    } catch (err) {
      toast.error('Lỗi', 'Không thể xóa ticket');
    }
  };

  const updateSupportField = event => {
    setSupportForm(current => ({ ...current, [event.target.name]: event.target.value }));
  };

  const submitSupportRequest = async event => {
    event.preventDefault();
    if (!supportType) return;
    setSupportSubmitting(true);
    const isShop = supportType === 'shop';
    const title = isShop
      ? '[🏪 ĐĂNG KÝ MANG QUA SHOP BẢO HÀNH]'
      : '[🛠️ YÊU CẦU KỸ THUẬT VIÊN TẬN NƠI]';
    const details = isShop
      ? `Chi nhánh: ${supportForm.branch}\nThời gian dự kiến mang qua: ${supportForm.time}\nSố điện thoại liên hệ: ${supportForm.phone}\nGhi chú tình trạng máy: ${supportForm.note || 'Không có'}`
      : `Địa chỉ chi tiết: ${supportForm.address}\nSố điện thoại liên hệ: ${supportForm.phone}\nKhung giờ hẹn kiểm tra: ${supportForm.time}\nGhi chú thiết bị: ${supportForm.note || 'Không có'}`;
    try {
      await ticketAPI.addComment(ticket.ticket_id, { content: `${title}\n${details}` });
      setSupportType('');
      setSupportForm(current => ({ ...current, time: '', phone: '', address: '', note: '' }));
      window.dispatchEvent(new CustomEvent('ticket-comments-updated', { detail: { ticketId: ticket.ticket_id } }));
      toast.success('Đã gửi yêu cầu hỗ trợ');
    } catch (error) {
      toast.error('Lỗi', error.response?.data?.message || 'Không thể gửi yêu cầu hỗ trợ.');
    } finally {
      setSupportSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Đang tải ticket...</p>
      </div>
    );
  }

  if (!ticket) return null;

  const canDeleteTicket = user?.role === 'admin'
    || String(ticket.creator_id) === String(user?.user_id);

  return (
    <div className="page-wrapper">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 mb-4" style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
        <span style={{ cursor: 'pointer', color: 'var(--text-link)' }} onClick={() => navigate('/tickets')}>
          ← Danh sách Ticket
        </span>
        <span>/</span>
        <span>#{String(ticket.ticket_id).slice(0, 8)}</span>
      </div>

      {/* Ticket Header */}
      <div className="card mb-6">
        <div className="flex items-center justify-between mb-4" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              TICKET #{String(ticket.ticket_id).slice(0, 8)}
            </span>
            <h1 style={{ fontSize: '1.4rem', marginTop: 6 }}>{ticket.title}</h1>
          </div>
          <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
            <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <CategoryBadge category={ticket.category} />
            </div>
            {canDeleteTicket && (
              <button className="btn btn-danger btn-sm" onClick={handleDelete} id="btn-delete-ticket">
                🗑️ Xóa ticket
              </button>
            )}
          </div>
        </div>

        {ticket.product && (
          <div className="mb-3 flex items-center gap-3 rounded-xl border border-[#00ff88]/15 bg-[#00ff88]/[0.04] p-3">
            <div className="h-10 w-10 overflow-hidden rounded-full border border-[#00ff88]/30">
              <AvatarImage avatar={ticket.creator?.avatar_url} name={ticket.creator?.full_name} />
            </div>
            <div>
              <p className="text-xs text-gray-500">Sản phẩm cần hỗ trợ</p>
              <p className="text-sm font-semibold text-[#00ff88]">{ticket.product}</p>
            </div>
          </div>
        )}
        <div
          style={{
            background: 'var(--bg-input)',
            borderRadius: 'var(--radius-sm)',
            padding: '16px',
            marginBottom: 16,
            fontSize: '0.9rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.7,
            whiteSpace: 'pre-wrap',
          }}
        >
          {ticket.description}
        </div>
        <MediaGallery attachments={ticket.attachments || []} />

        {/* Meta Info */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: 12,
          }}
        >
          {[
            { label: '👤 Người tạo', value: ticket.creator ? `${ticket.creator.full_name} (${ticket.creator.email})` : 'Người tạo không xác định' },
            { label: '🛠️ Phụ trách', value: ticket.assignee?.full_name || '⚠️ Chưa phân công' },
            { label: '📅 Tạo lúc', value: formatDate(ticket.created_at) },
            { label: '🔄 Cập nhật', value: formatDateShort(ticket.updated_at) },
          ].map(item => (
            <div key={item.label}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, marginBottom: 4 }}>
                {item.label}
              </div>
              <div style={{ fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                {item.value}
              </div>
            </div>
          ))}
        </div>

        {/* AI Summary from DB */}
        {ticket.ai_summary && (
          <div className="ai-summary-box mt-4">
            <div style={{ fontSize: '0.75rem', color: 'var(--ai-primary)', fontWeight: 600, marginBottom: 8 }}>
              🤖 Tóm tắt AI (đã lưu):
            </div>
            {ticket.ai_summary}
          </div>
        )}

      </div>

      {/* Detail Layout: Main + Sidebar */}
      <div className="ticket-detail-layout">
        {/* Left: Comments */}
        <div>
          <MultiModelTicketAssistant ticket={ticket} />
          <div className="card">
            <section className="mb-6 rounded-xl border border-cyan-400/20 bg-gradient-to-br from-cyan-950/30 to-slate-950/40 p-4">
              <h3 className="mb-3 text-sm font-bold text-cyan-100">Đặt lịch hỗ trợ tại ZillaGaming</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSupportType(current => current === 'shop' ? '' : 'shop')}
                  aria-expanded={supportType === 'shop'}
                  className="rounded-lg border border-cyan-300/30 bg-cyan-400/10 px-3 py-2 text-sm font-semibold text-cyan-100 hover:bg-cyan-400/20"
                >
                  🏪 Đăng ký mang qua Shop sửa / bảo hành
                </button>
                <button
                  type="button"
                  onClick={() => setSupportType(current => current === 'onsite' ? '' : 'onsite')}
                  aria-expanded={supportType === 'onsite'}
                  className="rounded-lg border border-violet-300/30 bg-violet-400/10 px-3 py-2 text-sm font-semibold text-violet-100 hover:bg-violet-400/20"
                >
                  🛠️ Yêu cầu Kỹ thuật viên đến tận nơi xem xét
                </button>
              </div>
              {supportType && (
                <form onSubmit={submitSupportRequest} className="mt-4 grid gap-3 rounded-xl border border-white/10 bg-black/20 p-4 md:grid-cols-2">
                  {supportType === 'shop' ? (
                    <label className="text-xs text-gray-300">
                      Chi nhánh ZillaGaming
                      <select name="branch" value={supportForm.branch} onChange={updateSupportField} className="form-control mt-1" required>
                        <option>Showroom Quận 1</option>
                        <option>Showroom Quận 10</option>
                        <option>Trung tâm Bảo hành Bình Thạnh</option>
                      </select>
                    </label>
                  ) : (
                    <label className="text-xs text-gray-300">
                      Địa chỉ chi tiết
                      <input name="address" value={supportForm.address} onChange={updateSupportField} className="form-control mt-1" required maxLength={300} placeholder="Số nhà, đường, phường/xã, quận/huyện" />
                    </label>
                  )}
                  <label className="text-xs text-gray-300">
                    {supportType === 'shop' ? 'Thời gian dự kiến mang qua' : 'Khung giờ hẹn kiểm tra'}
                    <input name="time" type="datetime-local" value={supportForm.time} onChange={updateSupportField} className="form-control mt-1" required />
                  </label>
                  <label className="text-xs text-gray-300">
                    Số điện thoại liên hệ
                    <input name="phone" type="tel" value={supportForm.phone} onChange={updateSupportField} className="form-control mt-1" required maxLength={30} autoComplete="tel" />
                  </label>
                  <label className="text-xs text-gray-300 md:col-span-2">
                    {supportType === 'shop' ? 'Ghi chú tình trạng máy' : 'Ghi chú thiết bị'}
                    <textarea name="note" value={supportForm.note} onChange={updateSupportField} className="form-control mt-1" rows={2} maxLength={1000} placeholder="Mô tả thêm tình trạng hoặc thiết bị..." />
                  </label>
                  <div className="flex gap-2 md:col-span-2">
                    <button type="submit" disabled={supportSubmitting} className="btn btn-primary">
                      {supportSubmitting ? 'Đang gửi...' : 'Gửi yêu cầu hỗ trợ'}
                    </button>
                    <button type="button" onClick={() => setSupportType('')} className="btn btn-secondary">Hủy</button>
                  </div>
                </form>
              )}
            </section>
            <CommentSection ticketId={ticket.ticket_id} />
          </div>
        </div>

        {/* Right: Update Panel + AI Panel */}
        <div>
          {/* Status Updater — Agent/Admin only */}
          {isAgentOrAdmin() && (
            <TicketStatusUpdater ticket={ticket} onUpdate={handleTicketUpdate} />
          )}

          {/* AI Panel — Agent/Admin only */}
          {isAgentOrAdmin() &&           <AIPanel ticketId={ticketId} />}
        </div>
      </div>
    </div>
  );
}
