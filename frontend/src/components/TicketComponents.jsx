import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { aiAPI, ticketAPI, userAPI } from '../api';
import useUIStore from '../store/uiStore';
import { StatusBadge, PriorityBadge, CategoryBadge } from './Badges';
import { AvatarImage, ImageVideoAttachments, MediaGallery } from './MediaComponents';
import useAuthStore from '../store/authStore';
import {
  STATUS_LABELS, PRIORITY_LABELS, CATEGORY_LABELS, formatDate, formatDateShort
} from '../utils';

// ============================================================
// AI PANEL COMPONENT
// ============================================================
export function AIPanel({ ticketId }) {
  const [summary, setSummary] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadingSuggest, setLoadingSuggest] = useState(false);
  const toast = useUIStore();

  const handleSummarize = async () => {
    setLoadingSummary(true);
    try {
      const res = await aiAPI.summarize(ticketId);
      setSummary(res.data.data.summary);
      toast.success('AI đã tóm tắt ticket');
    } catch (err) {
      toast.error('Lỗi AI', err.response?.data?.message || 'Không thể kết nối AI');
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleSuggest = async () => {
    setLoadingSuggest(true);
    try {
      const res = await aiAPI.suggest(ticketId);
      setSuggestions(res.data.data.suggestions || []);
      toast.success('AI đã gợi ý phản hồi');
    } catch (err) {
      toast.error('Lỗi AI', err.response?.data?.message || 'Không thể kết nối AI');
    } finally {
      setLoadingSuggest(false);
    }
  };

  return (
    <div className="ai-panel">
      <div className="ai-panel-header">
        <div className="ai-icon-container">🤖</div>
        <div>
          <div className="ai-panel-title">Trợ lý AI</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>GPT-4o powered</div>
        </div>
      </div>

      {/* Tóm tắt */}
      <div className="mb-4">
        <button
          className="btn btn-ai btn-sm w-full mb-4"
          onClick={handleSummarize}
          disabled={loadingSummary}
          id="btn-ai-summarize"
        >
          {loadingSummary ? (
            <><div className="ai-spinner" style={{ width: 14, height: 14 }} />Đang tóm tắt...</>
          ) : (
            <>📝 Tóm tắt ticket</>
          )}
        </button>

        {summary && (
          <div className="ai-summary-box">
            <div style={{ fontSize: '0.75rem', color: 'var(--ai-primary)', fontWeight: 600, marginBottom: 8 }}>
              📋 Tóm tắt AI:
            </div>
            {summary}
          </div>
        )}
      </div>

      <hr className="divider" />

      {/* Gợi ý phản hồi */}
      <div>
        <button
          className="btn btn-ai btn-sm w-full mb-4"
          onClick={handleSuggest}
          disabled={loadingSuggest}
          id="btn-ai-suggest"
        >
          {loadingSuggest ? (
            <><div className="ai-spinner" style={{ width: 14, height: 14 }} />Đang tạo gợi ý...</>
          ) : (
            <>💡 Gợi ý phản hồi</>
          )}
        </button>

        {suggestions.length > 0 && (
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--ai-primary)', fontWeight: 600, marginBottom: 8 }}>
              💬 Chọn một gợi ý để dùng:
            </div>
            {suggestions.map((s, i) => (
              <div
                key={i}
                className="ai-suggestion"
                onClick={() => {
                  // Copy to clipboard
                  navigator.clipboard?.writeText(s);
                  // Dispatch event để CommentForm nhận
                  window.dispatchEvent(new CustomEvent('ai-suggestion', { detail: s }));
                  toast.info('Đã chèn gợi ý vào ô trả lời');
                }}
                title="Nhấn để chèn vào ô trả lời"
              >
                <span style={{ color: 'var(--ai-primary)', fontWeight: 600 }}>#{i + 1}</span>{' '}
                {s}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// COMMENT SECTION COMPONENT
// ============================================================
export function CommentSection({ ticketId }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const toast = useUIStore();
  const { user } = useAuthStore();

  const fetchComments = async () => {
    try {
      const res = await ticketAPI.getComments(ticketId);
      setComments(res.data.data);
    } catch (err) {
      toast.error('Lỗi', err.response?.data?.message || 'Không thể tải bình luận');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComments();

    // Lắng nghe AI suggestion
    const handler = (e) => setContent(e.detail);
    const refreshHandler = (event) => {
      if (String(event.detail?.ticketId) === String(ticketId)) fetchComments();
    };
    window.addEventListener('ai-suggestion', handler);
    window.addEventListener('ticket-comments-updated', refreshHandler);
    return () => {
      window.removeEventListener('ai-suggestion', handler);
      window.removeEventListener('ticket-comments-updated', refreshHandler);
    };
  }, [ticketId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim() && attachments.length === 0) return;
    setSubmitting(true);
    try {
      await ticketAPI.addComment(ticketId, { content, attachments });
      setContent('');
      setAttachments([]);
      await fetchComments();
      toast.success('Đã gửi bình luận');
    } catch (err) {
      toast.error('Lỗi', err.response?.data?.message || 'Không thể gửi bình luận');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <h3 className="mb-4" style={{ fontSize: '1rem', fontWeight: 700 }}>
        💬 Trao đổi ({comments.length})
      </h3>

      {loading ? (
        <div className="loading-state" style={{ padding: 20 }}>
          <div className="spinner" style={{ width: 24, height: 24 }} />
        </div>
      ) : comments.length === 0 ? (
        <div className="empty-state" style={{ padding: '30px 0' }}>
          <div className="empty-state-icon">💬</div>
          <div className="empty-state-title">Chưa có trao đổi nào</div>
        </div>
      ) : (
        <div className="comment-list mb-6">
          {comments.map(comment => {
            const isShopRequest = comment.content?.includes('[🏪 ĐĂNG KÝ MANG QUA SHOP BẢO HÀNH]');
            const isOnsiteRequest = comment.content?.includes('[🛠️ YÊU CẦU KỸ THUẬT VIÊN TẬN NƠI]');
            const isSupportRequest = isShopRequest || isOnsiteRequest;
            return (
              <div key={comment.comment_id} className={`comment-item ${isSupportRequest ? 'rounded-xl border border-cyan-400/40 bg-cyan-400/[0.04] p-3' : ''}`}>
                <div className="comment-avatar overflow-hidden">
                  <AvatarImage avatar={comment.author_avatar_url} name={comment.author_name} />
                </div>
                <div className="comment-bubble">
                  <div className="comment-header">
                    <span className="comment-author">{comment.author_name}</span>
                    {isSupportRequest && (
                      <span className="rounded-full bg-cyan-400/15 px-2 py-1 text-[11px] font-semibold text-cyan-200">
                        {isShopRequest ? '🏪 Yêu cầu mang qua Shop' : '🛠️ Yêu cầu hỗ trợ tận nơi'}
                      </span>
                    )}
                    {comment.author_role !== 'customer' && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--brand-primary-light)' }}>
                        🛠️
                      </span>
                    )}
                    {comment.is_ai_generated && (
                      <span className="comment-ai-tag">🤖 AI</span>
                    )}
                    <span className="comment-time">{formatDateShort(comment.created_at)}</span>
                  </div>
                  <div className="comment-content">{comment.content}</div>
                  <MediaGallery attachments={comment.attachments || []} />
                  {isSupportRequest && ['admin', 'agent'].includes(user?.role) && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm mt-3"
                      onClick={async () => {
                        try {
                          const requestDetails = comment.content
                            .replace('[🏪 ĐĂNG KÝ MANG QUA SHOP BẢO HÀNH]', '')
                            .replace('[🛠️ YÊU CẦU KỸ THUẬT VIÊN TẬN NƠI]', '')
                            .trim();
                          await ticketAPI.addComment(ticketId, {
                            content: `✅ ZillaGaming xác nhận đã tiếp nhận lịch hẹn hỗ trợ của bạn.\n\n${requestDetails}\n\nNhân viên sẽ liên hệ qua số điện thoại bạn cung cấp để xác nhận thời gian tiếp nhận.`,
                          });
                          await fetchComments();
                          toast.success('Đã gửi xác nhận lịch hẹn');
                        } catch (error) {
                          toast.error('Lỗi', error.response?.data?.message || 'Không thể gửi xác nhận lịch hẹn.');
                        }
                      }}
                    >
                      ✅ Xác nhận lịch hẹn hỗ trợ
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Form gửi comment */}
      <form onSubmit={handleSubmit} id="comment-form">
        <div className="form-group">
          <textarea
            className="form-control"
            id="comment-content"
            placeholder="Viết bình luận..."
            value={content}
            onChange={e => setContent(e.target.value)}
            rows={4}
          />
        </div>
        <div className="mb-4">
          <ImageVideoAttachments attachments={attachments} setAttachments={setAttachments} label="Minh chứng đính kèm bình luận" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || (!content.trim() && attachments.length === 0)}
            id="btn-submit-comment"
            style={{ marginLeft: 'auto' }}
          >
            {submitting ? '⏳ Đang gửi...' : '📤 Gửi'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ============================================================
// TICKET STATUS UPDATER
// ============================================================
export function TicketStatusUpdater({ ticket, onUpdate }) {
  const [agents, setAgents] = useState([]);
  const [updating, setUpdating] = useState(false);
  const toast = useUIStore();

  useEffect(() => {
    userAPI.getAll()
      .then(res => setAgents(res.data.data.filter(user => user.role !== 'customer')))
      .catch(err => toast.error('Lỗi', err.response?.data?.message || 'Không thể tải danh sách nhân viên'));
  }, []);

  const handleChange = async (field, value) => {
    setUpdating(true);
    try {
      const res = await ticketAPI.update(ticket.ticket_id, { [field]: value });
      onUpdate(res.data.data);
      toast.success('Đã cập nhật ticket');
    } catch (err) {
      toast.error('Lỗi', err.response?.data?.message);
    } finally {
      setUpdating(false);
    }
  };

  const statuses = ['open', 'in_progress', 'resolved', 'closed'];
  const priorities = ['low', 'normal', 'high', 'urgent'];

  return (
    <div className="card mb-4">
      <div className="card-header">
        <h4 className="card-title">⚙️ Cập nhật Ticket</h4>
        {updating && <div className="spinner" style={{ width: 20, height: 20 }} />}
      </div>

      <div className="form-group">
        <label className="form-label">Trạng thái</label>
        <select
          className="form-control"
          value={ticket.status}
          onChange={e => handleChange('status', e.target.value)}
          id="select-status"
        >
          {statuses.map(s => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label className="form-label">Độ ưu tiên</label>
        <select
          className="form-control"
          value={ticket.priority}
          onChange={e => handleChange('priority', e.target.value)}
          id="select-priority"
        >
          {priorities.map(p => (
            <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label className="form-label">Phân công cho</label>
        <select
          className="form-control"
          value={ticket.assignee_id || ''}
          onChange={e => handleChange('assignee_id', e.target.value || null)}
          id="select-assignee"
        >
          <option value="">-- Chưa phân công --</option>
          {agents.map(a => (
            <option key={a.user_id} value={a.user_id}>{a.full_name} ({a.role})</option>
          ))}
        </select>
      </div>
    </div>
  );
}
