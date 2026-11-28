import { useRef, useState } from 'react';
import { aiAPI, ticketAPI } from '../api';
import AIModelSelector from './AIModelSelector';
import AIDispatchActions from './AIDispatchActions';
import AIFormattedText from './AIFormattedText';

function requestedSupportType(text) {
  if (/kỹ thuật viên|tận nhà|qua nhà|đến nhà/i.test(text)) return 'onsite';
  if (/mang qua shop|qua shop|đem qua shop|tại shop/i.test(text)) return 'shop';
  return '';
}

export default function MultiModelTicketAssistant({ ticket }) {
  const [model, setModel] = useState('auto');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const requestSequence = useRef(0);

  async function diagnose() {
    setLoading(true);
    setError('');
    try {
      const commentsResponse = await ticketAPI.getComments(ticket.ticket_id);
      const response = await aiAPI.diagnoseTicket({
        ticket: {
          title: ticket.title,
          description: ticket.description,
          product: ticket.product,
          category: ticket.category?.name || ticket.category_name || ticket.category || '',
          priority: ticket.priority,
          status: ticket.status,
        },
        comments: (commentsResponse.data.data || []).map(comment => ({
          author_name: comment.author_name,
          content: comment.content,
        })),
        preferredModel: model,
        model,
      });
      setResult(response.data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Không thể chẩn đoán ticket. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }

  function resetConversation() {
    requestSequence.current += 1;
    setMessages([]);
    setChatInput('');
    setChatLoading(false);
    setDispatching(false);
    setError('');
    setResult(null);
  }

  async function sendMessage(message = chatInput) {
    const text = message.trim();
    if (!text || chatLoading) return;
    const requestId = ++requestSequence.current;
    const nextMessages = [...messages, { role: 'user', content: text }];
    setMessages(nextMessages);
    setChatInput('');
    setError('');
    setChatLoading(true);
    try {
      const commentsResponse = await ticketAPI.getComments(ticket.ticket_id);
      const comments = (commentsResponse.data.data || []).map(comment => ({
        author_name: comment.author_name || 'Người dùng',
        content: String(comment.content || '').slice(0, 2000),
      }));
      const response = await aiAPI.chat({
        messages: nextMessages.slice(-20),
        preferredModel: model,
        model,
        context: {
          title: String(ticket.title || '').slice(0, 300),
          description: String(ticket.description || '').slice(0, 10000),
          product: typeof ticket.product === 'string' ? ticket.product.slice(0, 300) : '',
          category: String(ticket.category?.name || ticket.category_name || (typeof ticket.category === 'string' ? ticket.category : '')).slice(0, 300),
          status: String(ticket.status || '').slice(0, 300),
          comments: comments.slice(-10),
        },
      });
      if (requestId !== requestSequence.current) return;
      setMessages(current => [...current, {
        role: 'assistant',
        content: response.data.data.answer,
        modelName: response.data.data.modelName,
        requestedType: requestedSupportType(text),
        requestId,
      }]);
    } catch (requestError) {
      if (requestId === requestSequence.current) {
        setError(requestError.response?.data?.message || 'Không thể kết nối trợ lý AI. Vui lòng thử lại.');
      }
    } finally {
      if (requestId === requestSequence.current) setChatLoading(false);
    }
  }

  async function submitDispatch(type, details) {
    setDispatching(true);
    setError('');
    const dispatchId = `#DP-ZILLA-${Date.now().toString(36).toUpperCase()}`;
    const isShop = type === 'shop';
    const content = [
      `🤖🛠️ LỆNH ĐIỀU PHỐI ZILLAGAMING ${dispatchId}`,
      `Hình thức: ${isShop ? 'Mang sản phẩm qua Shop' : 'Kỹ thuật viên đến tận nơi'}`,
      isShop ? `Chi nhánh tiếp nhận: ${details.branch}` : `Địa chỉ hẹn: ${details.address}`,
      `Số điện thoại liên hệ: ${details.phone}`,
      `Khung giờ hẹn: ${details.time}`,
      `Ghi chú thiết bị: ${details.note || 'Không có'}`,
      `Ticket: ${ticket.title} (#${String(ticket.ticket_id).slice(0, 8)})`,
      '',
      'Yêu cầu được Zilla AI ghi nhận và chuyển đến bộ phận Kỹ thuật viên để tiếp nhận lịch.',
    ].join('\n');
    try {
      await ticketAPI.addComment(ticket.ticket_id, { content });
      window.dispatchEvent(new CustomEvent('ticket-comments-updated', { detail: { ticketId: ticket.ticket_id } }));
      setMessages(current => [...current, {
        role: 'assistant',
        content: `✅ Zilla AI đã phát lệnh điều phối thành công! Mã phiếu ${dispatchId} đã được ghi nhận vào Ticket và chuyển cho bộ phận Kỹ thuật viên.`,
      }]);
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Không thể gửi lệnh điều phối vào Ticket. Vui lòng thử lại.');
      return false;
    } finally {
      setDispatching(false);
    }
  }

  function insertDraft(draft) {
    if (!draft) return;
    window.dispatchEvent(new CustomEvent('ai-suggestion', { detail: draft }));
    document.getElementById('comment-content')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return (
    <section className="mb-5 rounded-2xl border border-violet-400/20 bg-gradient-to-br from-violet-950/40 to-[#111827] p-5 shadow-lg">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-violet-200">💬 Trò chuyện trực tiếp cùng Chuyên gia AI Zilla</h2>
          <p className="mt-1 text-xs text-gray-400">AI đã nắm tiêu đề, mô tả, danh mục và lịch sử bình luận của Ticket này.</p>
        </div>
        <AIModelSelector value={model} onChange={setModel} />
      </div>

      <div className="mb-4 rounded-xl border border-white/10 bg-black/20 p-3" aria-live="polite">
        {messages.length === 0 ? (
          <p className="text-sm text-gray-300">Xin chào! Tôi đã đọc ngữ cảnh Ticket. Bạn có thể hỏi thêm cách tự kiểm tra hoặc yêu cầu hỗ trợ.</p>
        ) : (
          <div className="space-y-3">
            {messages.map((message, index) => (
              <div key={`${index}-${message.role}`} className={`zilla-chat-message ${message.role === 'user' ? 'zilla-chat-user' : 'zilla-chat-assistant'}`}>
                <AIFormattedText>{message.content}</AIFormattedText>
                {message.modelName && <span className="mt-1 block text-[10px] opacity-60">{message.modelName}</span>}
                {message.role === 'assistant' && (
                  <>
                    <button type="button" onClick={() => insertDraft(message.content)}
                      className="mt-2 rounded-lg border border-violet-300/30 px-3 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-400/10">
                      📋 Chèn hướng dẫn này vào Bình luận Ticket
                    </button>
                    <AIDispatchActions onConfirm={submitDispatch} requestedType={message.requestedType}
                      requestId={message.requestId} submitting={dispatching} />
                    <button type="button" onClick={resetConversation}
                      className="mt-2 block text-xs font-semibold text-cyan-200 underline decoration-cyan-200/40 underline-offset-2">
                      Bắt đầu chủ đề mới
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
        {chatLoading && <p className="mt-3 text-xs text-gray-400">Zilla AI đang xem lại ngữ cảnh Ticket và trả lời...</p>}
      </div>

      <form onSubmit={event => { event.preventDefault(); sendMessage(); }} className="flex gap-2">
        <input value={chatInput} onChange={event => setChatInput(event.target.value)} maxLength={4000}
          placeholder="Hỏi thêm AI cách tự kiểm tra chi tiết hoặc yêu cầu hỗ trợ..."
          aria-label="Tin nhắn cho Chuyên gia AI Zilla"
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-2 text-sm text-white outline-none focus:border-violet-300/50" />
        <button type="submit" disabled={chatLoading || !chatInput.trim()}
          className="rounded-lg bg-violet-500/20 px-4 text-sm font-semibold text-violet-100 hover:bg-violet-500/30 disabled:opacity-40">Gửi</button>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={resetConversation}
          className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-gray-300 hover:bg-white/5">
          🔄 Làm mới hội thoại AI
        </button>
        <button type="button" onClick={diagnose} disabled={loading}
          className="rounded-lg bg-violet-500/20 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/30 disabled:cursor-wait disabled:opacity-50">
          {loading ? '⏳ Đang phân tích ticket...' : '✨ Phân tích Ticket này'}
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}

      {result && (
        <div className="mt-4 space-y-4 text-sm text-gray-300">
          <div>
            <h3 className="mb-1 font-semibold text-violet-200">📌 1. Tóm tắt &amp; Nhận định nhanh</h3>
            <AIFormattedText>{result.diagnosis}</AIFormattedText>
          </div>
          <div>
            <h3 className="mb-1 font-semibold text-violet-200">🛠️ 2. Hướng dẫn thao tác từng bước</h3>
            <ol className="list-decimal space-y-1 pl-5">{result.steps?.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}</ol>
          </div>
          <div>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-violet-200">3. Bản nháp phản hồi</h3>
              <span className="text-xs text-gray-400">{result.modelName || result.model}</span>
            </div>
            <AIFormattedText className="rounded-xl border border-white/10 bg-black/20 p-3">{result.responseDraft}</AIFormattedText>
            <button type="button" onClick={() => insertDraft(result.responseDraft)}
              className="mt-3 rounded-lg border border-violet-300/30 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-400/10">
              📋 Chèn hướng dẫn này vào Bình luận Ticket
            </button>
            <AIDispatchActions onConfirm={submitDispatch} submitting={dispatching} />
          </div>
        </div>
      )}
    </section>
  );
}
