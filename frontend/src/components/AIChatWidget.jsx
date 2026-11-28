import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { aiAPI, ticketAPI } from '../api';
import AIModelSelector from './AIModelSelector';
import AIDispatchActions from './AIDispatchActions';
import AIFormattedText from './AIFormattedText';
import useAuthStore from '../store/authStore';

const QUICK_PROMPTS = [
  'Chính sách bảo hành',
  'Lỗi thiết bị không nhận USB',
  'Đặt lịch kỹ thuật viên tận nơi',
  'Mang máy qua Shop sửa',
];
const MODEL_LABELS = {
  auto: 'Tự động chọn model',
  'gpt-4o': 'GPT-4o • Kỹ sư Phần cứng Zilla',
  'claude-3-5-sonnet': 'Claude 3.5 • Chuyên viên Bảo hành & CSKH',
  'gemini-1.5-pro': 'Gemini 1.5 Pro • Chuyên gia Giải pháp & Tương thích',
  'deepseek-r1': 'DeepSeek R1 • Chẩn đoán Nhanh (Quick-Fix)',
};

export default function AIChatWidget() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();
  const [open, setOpen] = useState(false);
  const [model, setModel] = useState('auto');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dispatching, setDispatching] = useState(false);
  const requestSequence = useRef(0);

  function resetChat() {
    requestSequence.current += 1;
    setMessages([]);
    setInput('');
    setError('');
    setLoading(false);
    setDispatching(false);
  }

  async function sendMessage(message = input) {
    const text = message.trim();
    if (!text || loading) return;
    const requestId = ++requestSequence.current;
    const requestedType = /kỹ thuật viên|tận nhà|qua nhà|đến nhà/i.test(text)
      ? 'onsite'
      : /mang qua shop|qua shop|đem qua shop|tại shop/i.test(text) ? 'shop' : '';
    const nextMessages = [...messages, { role: 'user', content: text }];
    setMessages(nextMessages);
    setInput('');
    setError('');
    setLoading(true);
    try {
      const response = await aiAPI.chat({
        messages: nextMessages.slice(-20),
        preferredModel: model,
        model,
      });
      const answer = response.data.data;
      if (requestId !== requestSequence.current) return;
      setMessages(current => [...current, {
        role: 'assistant',
        content: answer.answer,
        modelName: answer.modelName || MODEL_LABELS[answer.model] || answer.model,
        requestedType,
        requestId,
      }]);
    } catch (requestError) {
      if (requestId === requestSequence.current) {
        setError(requestError.response?.data?.message || 'Không thể kết nối trợ lý AI. Vui lòng thử lại.');
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }

  async function submitDispatch(type, details) {
    if (!isAuthenticated || !user) {
      setError('Vui lòng đăng nhập để AI có thể tạo Ticket và gửi lệnh điều phối.');
      return false;
    }
    setDispatching(true);
    setError('');
    const dispatchId = `#DP-ZILLA-${Date.now().toString(36).toUpperCase()}`;
    const isShop = type === 'shop';
    const requestDetails = [
      `Mã phiếu điều phối: ${dispatchId}`,
      `Hình thức: ${isShop ? 'Mang sản phẩm qua Shop' : 'Kỹ thuật viên đến tận nơi'}`,
      isShop ? `Chi nhánh tiếp nhận: ${details.branch}` : `Địa chỉ hẹn: ${details.address}`,
      `Thời gian hẹn: ${details.time}`,
      `Số điện thoại: ${details.phone}`,
      `Ghi chú thiết bị: ${details.note || 'Không có'}`,
    ].join('\n');
    let createdTicket;
    try {
      const ticketResponse = await ticketAPI.create({
        title: `[AI điều phối] ${isShop ? 'Đặt lịch mang thiết bị qua Shop' : 'Yêu cầu kỹ thuật viên tận nơi'}`,
        description: `Khách hàng nhờ Zilla AI tạo lệnh hỗ trợ trực tiếp.\n${requestDetails}`,
        product: 'Sản phẩm cần hỗ trợ',
        priority: 'normal',
      });
      createdTicket = ticketResponse.data.data;
      await ticketAPI.addComment(createdTicket.ticket_id, {
        content: `🤖🛠️ LỆNH ĐIỀU PHỐI ZILLAGAMING ${requestDetails}\n\nBộ phận Kỹ thuật viên vui lòng tiếp nhận và xác nhận lịch với khách hàng.`,
      });
      const confirmation = `✅ Zilla AI đã tạo Ticket và phát lệnh điều phối thành công! Mã phiếu ${dispatchId} đã được ghi nhận vào Ticket #${String(createdTicket.ticket_id).slice(0, 8)}.`;
      setMessages(current => [...current, { role: 'assistant', content: confirmation }]);
      navigate(`/tickets/${createdTicket.ticket_id}`, { state: { ticket: createdTicket } });
      return true;
    } catch (requestError) {
      if (createdTicket) {
        setError(`Ticket #${String(createdTicket.ticket_id).slice(0, 8)} đã được tạo nhưng chưa gửi được lệnh điều phối. Vui lòng mở Ticket và thử lại bình luận.`);
      } else {
        setError(requestError.response?.data?.message || 'Không thể tạo Ticket điều phối. Vui lòng thử lại.');
      }
      return false;
    } finally {
      setDispatching(false);
    }
  }

  return (
    <div className="zilla-chat-widget">
      {open && (
        <section className="zilla-chat-panel" aria-label="Trợ lý chat Zilla AI">
          <header className="flex items-center justify-between gap-3 border-b border-white/10 p-4">
            <div>
              <h2 className="font-bold text-white">🤖 Zilla AI</h2>
              <p className="text-xs text-gray-400">{MODEL_LABELS[model] || 'Tư vấn kỹ thuật gaming'}</p>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={resetChat} aria-label="Làm mới cuộc trò chuyện"
                className="rounded-lg px-2 py-1 text-xs text-cyan-200 hover:bg-white/10">
                🔄 Làm mới
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Đóng chat" className="rounded-lg px-2 py-1 text-gray-400 hover:bg-white/10 hover:text-white">✕</button>
            </div>
          </header>
          <div className="border-b border-white/10 px-4 py-3">
            <AIModelSelector value={model} onChange={setModel} />
          </div>
          <div className="zilla-chat-messages" aria-live="polite">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-300">Xin chào! Bạn cần hỗ trợ thiết bị nào?</p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map(prompt => (
                    <button key={prompt} type="button" onClick={() => sendMessage(prompt)} disabled={loading}
                      className="rounded-full border border-[#00d4ff]/20 px-3 py-1.5 text-left text-xs text-cyan-200 hover:bg-[#00d4ff]/10 disabled:opacity-50">
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : messages.map((message, index) => (
              <div key={`${index}-${message.role}`} className={`zilla-chat-message ${message.role === 'user' ? 'zilla-chat-user' : 'zilla-chat-assistant'}`}>
                <AIFormattedText>{message.content}</AIFormattedText>
                {message.modelName && <span className="mt-1 block text-[10px] opacity-60">{message.modelName}</span>}
                {message.role === 'assistant' && (
                  <>
                    <AIDispatchActions
                      onConfirm={submitDispatch}
                      requestedType={message.requestedType}
                      requestId={message.requestId}
                      submitting={dispatching}
                    />
                    <button type="button" onClick={resetChat}
                      className="mt-2 text-xs font-semibold text-cyan-200 underline decoration-cyan-200/40 underline-offset-2">
                      Бắt đầu chủ đề mới
                    </button>
                  </>
                )}
              </div>
            ))}
            {loading && <p className="text-xs text-gray-500">Zilla AI đang trả lời...</p>}
            {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
          </div>
          <form onSubmit={event => { event.preventDefault(); sendMessage(); }} className="flex gap-2 border-t border-white/10 p-3">
            <input value={input} onChange={event => setInput(event.target.value)} maxLength={4000}
              placeholder="Nhập câu hỏi..." aria-label="Tin nhắn cho Zilla AI"
              className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-2 text-sm text-white outline-none focus:border-[#00d4ff]/50" />
            <button type="submit" disabled={loading || !input.trim()}
              className="rounded-lg bg-cyan-400/15 px-3 text-sm font-semibold text-cyan-200 hover:bg-cyan-400/25 disabled:opacity-40">Gửi</button>
          </form>
        </section>
      )}
      <button type="button" onClick={() => setOpen(current => !current)} aria-expanded={open}
        className="zilla-chat-launcher">
        🤖 Zilla AI
      </button>
    </div>
  );
}
