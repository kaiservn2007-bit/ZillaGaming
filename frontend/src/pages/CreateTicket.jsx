import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { aiAPI, categoryAPI, ticketAPI } from '../api';
import { ImageVideoAttachments } from '../components/MediaComponents';
import AIModelSelector from '../components/AIModelSelector';
import useAuthStore from '../store/authStore';
import useUIStore from '../store/uiStore';
import { PRODUCT_CATALOG } from '../data/productCatalog';
import { cacheTicketEvidence } from '../utils/ticketEvidence';
import zillaLogo from '../assets/zillaGaming-fotor-bg-remover.png';

const PRIORITIES = [
  { value: 'low', label: 'Thấp', color: '#00ff88', icon: '🟢', description: 'Vấn đề nhỏ, chưa ảnh hưởng nhiều; có thể chờ.' },
  { value: 'normal', label: 'Bình thường / Trung bình', color: '#facc15', icon: '🟡', description: 'Cần hỗ trợ trong thời gian sớm.' },
  { value: 'high', label: 'Cao', color: '#fb923c', icon: '🟠', description: 'Ảnh hưởng đáng kể đến trải nghiệm sử dụng.' },
  { value: 'urgent', label: 'Khẩn cấp', color: '#fb7185', icon: '🔴', description: 'Thiết bị không thể sử dụng hoặc hệ thống dừng hoạt động.' },
];

const CATEGORY_ICONS = ['🔧', '💳', '💬', '🐛', '✨', '🛠️'];
const CATEGORY_MATCHES = {
  technical: ['technical', 'technical support', 'bug report', 'kỹ thuật', 'lỗi kỹ thuật'],
  warranty: ['warranty', 'bảo hành', 'general'],
  payment: ['payment', 'billing', 'thanh toán'],
  other: ['other', 'general', 'khác', 'chưa phân loại'],
};

function normalizeCategoryName(value = '') {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').trim();
}

function isRepeatedTitle(value) {
  return /^([\s\S])\1+$/u.test(value.trim());
}

export default function CreateTicket() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useUIStore();
  const user = useAuthStore(state => state.user);
  const requestedProduct = PRODUCT_CATALOG.find(item => item.sku === searchParams.get('product'));
  const [productQuery, setProductQuery] = useState(requestedProduct?.sku || '');
  const [productSku, setProductSku] = useState(requestedProduct?.sku || '');
  const [showProductSuggestions, setShowProductSuggestions] = useState(false);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoryError, setCategoryError] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState('normal');
  const [aiModel, setAiModel] = useState('auto');
  const [aiTips, setAiTips] = useState([]);
  const [aiSummary, setAiSummary] = useState('');
  const [aiModelName, setAiModelName] = useState('');
  const [aiError, setAiError] = useState('');
  const [classifying, setClassifying] = useState(false);
  const [attachments, setAttachments] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    categoryAPI.getAll()
      .then(response => {
        if (active) {
          const availableCategories = response.data.data || [];
          setCategories(availableCategories);
          if (availableCategories.length) {
            setCategoryId(current => current || String(availableCategories[0].category_id));
          }
        }
      })
      .catch(error => {
        if (active) setCategoryError(error.response?.data?.message || 'Không thể tải danh mục. Bạn vẫn có thể gửi ticket không phân loại.');
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });
    return () => { active = false; };
  }, []);

  const chosenProduct = useMemo(
    () => PRODUCT_CATALOG.find(item => item.sku === productSku),
    [productSku]
  );
  const productSuggestions = useMemo(() => {
    const query = productQuery.trim().toLowerCase();
    if (!query) return PRODUCT_CATALOG.slice(0, 8);
    return PRODUCT_CATALOG.filter(item =>
      item.sku.toLowerCase().includes(query) || item.name.toLowerCase().includes(query)
    ).slice(0, 8);
  }, [productQuery]);

  function selectProduct(item) {
    setProductSku(item.sku);
    setProductQuery(item.sku);
    setShowProductSuggestions(false);
    setErrors(current => ({ ...current, product: '' }));
  }

  async function handleAIClassify() {
    if (!description.trim()) {
      setAiError('Hãy nhập mô tả sự cố trước khi nhờ AI phân tích.');
      return;
    }
    setClassifying(true);
    setAiError('');
    try {
      const response = await aiAPI.classifyTicket({
        subject: title.trim() || description.trim().slice(0, 100),
        description: description.trim(),
        productName: chosenProduct?.name || productQuery.trim(),
        preferredModel: aiModel,
      });
      const result = response.data.data;
      if (['low', 'normal', 'high', 'urgent'].includes(result.priority)) setPriority(result.priority);
      const categoryCandidates = CATEGORY_MATCHES[result.category] || CATEGORY_MATCHES.other;
      const matchingCategory = categories.find(category => {
        const categoryName = normalizeCategoryName(category.name);
        return categoryCandidates.some(candidate => categoryName.includes(normalizeCategoryName(candidate)));
      });
      if (matchingCategory) setCategoryId(String(matchingCategory.category_id));
      setAiTips(Array.isArray(result.quickTips) ? result.quickTips : []);
      setAiSummary(result.summary || '');
      setAiModelName(result.modelName || result.model || '');
    } catch (error) {
      setAiError(error.response?.data?.message || 'Không thể phân tích ticket bằng AI. Vui lòng thử lại.');
    } finally {
      setClassifying(false);
    }
  }

  function validate() {
    const nextErrors = {};
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    if (trimmedTitle.length < 5) nextErrors.title = 'Tiêu đề cần có ít nhất 5 ký tự.';
    else if (isRepeatedTitle(trimmedTitle)) nextErrors.title = 'Tiêu đề không hợp lệ vì chỉ lặp lại cùng một ký tự.';
    if (trimmedDescription.length < 10 && attachments.length === 0) {
      nextErrors.description = 'Mô tả cần có ít nhất 10 ký tự. Nếu mô tả ngắn hơn, vui lòng đính kèm ảnh hoặc video minh chứng.';
    }
    if (!chosenProduct) nextErrors.product = 'Hãy nhập mã SKU hoặc chọn một sản phẩm trong danh sách gợi ý.';
    if (categories.length && !categories.some(category => String(category.category_id) === String(categoryId))) {
      nextErrors.category = 'Vui lòng chọn một danh mục lỗi.';
    }
    if (!['low', 'normal', 'high', 'urgent'].includes(priority)) {
      nextErrors.priority = 'Vui lòng chọn một mức độ ưu tiên hợp lệ.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const response = await ticketAPI.create({
        title: title.trim(),
        description: description.trim(),
        product: chosenProduct.name,
        product_details: {
          sku: chosenProduct.sku,
          name: chosenProduct.name,
          price: chosenProduct.price,
          warranty: chosenProduct.warranty,
        },
        category_id: categoryId || null,
        priority,
        attachments,
      });
      const ticketId = response.data.data.ticket_id;
      cacheTicketEvidence(ticketId, attachments);
      toast.success('Tạo ticket thành công', 'Nhân viên hỗ trợ sẽ sớm liên hệ với bạn.');
      navigate(`/tickets/${ticketId}`, { state: { ticket: response.data.data } });
    } catch (error) {
      const message = error.response?.data?.message || 'Không thể tạo ticket. Vui lòng thử lại.';
      toast.error('Không thể tạo ticket', message);
      setErrors({ submit: message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0b0f17] text-gray-200">
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0b0f17]/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <img src={zillaLogo} alt="Zilla Gaming" className="h-12 w-12 object-contain" />
            <span className="font-extrabold uppercase tracking-wide" style={{ fontFamily: 'Orbitron, sans-serif' }}>
              <span className="text-white">Zilla </span><span className="text-[#00ff88]">Gaming</span>
            </span>
          </Link>
          <div className="flex items-center gap-2 text-sm">
            <span className="hidden text-gray-500 sm:inline">Xin chào, {user?.full_name}</span>
            <Link to="/dashboard" className="rounded-lg border border-white/10 px-3 py-2 text-gray-300 hover:border-[#00d4ff]/40 hover:text-[#00d4ff]">← Dashboard</Link>
            <Link to="/" className="hidden rounded-lg border border-white/10 px-3 py-2 text-gray-300 hover:border-[#00ff88]/40 sm:inline-flex">Cửa hàng</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-7">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.22em] text-[#00ff88]">Zilla Gaming Support</p>
          <h1 className="text-3xl font-extrabold text-white">Tạo Ticket Hỗ Trợ</h1>
          <p className="mt-2 text-sm text-gray-500">Chia sẻ chi tiết sự cố và minh chứng để đội kỹ thuật hỗ trợ bạn chính xác hơn.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="rounded-2xl border border-[#00ff88]/15 bg-[#141b26] p-5 shadow-[0_0_30px_#00ff8808] sm:p-6">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-white">01 · Sản phẩm cần hỗ trợ</h2>
              <p className="mt-1 text-sm text-gray-500">Chọn thiết bị gặp vấn đề để kỹ thuật viên nắm đúng ngữ cảnh.</p>
            </div>
            <label htmlFor="ticket-product" className="mb-2 block text-sm font-semibold text-gray-300">Mã sản phẩm (SKU) hoặc tên sản phẩm</label>
            <div className="relative">
              <input
                id="ticket-product"
                value={productQuery}
                onFocus={() => setShowProductSuggestions(true)}
                onChange={event => {
                  const value = event.target.value;
                  setProductQuery(value);
                  setProductSku('');
                  const exactMatch = PRODUCT_CATALOG.find(item =>
                    item.sku.toLowerCase() === value.trim().toLowerCase()
                    || item.name.toLowerCase() === value.trim().toLowerCase()
                  );
                  if (exactMatch) setProductSku(exactMatch.sku);
                  setShowProductSuggestions(true);
                  setErrors(current => ({ ...current, product: '' }));
                }}
                placeholder="Ví dụ: ZG-MON27 hoặc ASUS ROG"
                autoComplete="off"
                className="w-full rounded-xl border border-white/10 bg-[#0b0f17] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-[#00d4ff]/60"
              />
              {showProductSuggestions && productSuggestions.length > 0 && (
                <div className="absolute z-20 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-[#00d4ff]/20 bg-[#0b0f17] p-2 shadow-2xl">
                  {productSuggestions.map(item => (
                    <button
                      key={item.sku}
                      type="button"
                      onClick={() => selectProduct(item)}
                      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-white/[0.06]"
                    >
                      <span className="w-10 shrink-0 font-mono text-xs text-[#00d4ff]">{item.sku}</span>
                      <span className="min-w-0 flex-1 truncate text-sm text-gray-200">{item.name}</span>
                      <span className="shrink-0 text-xs text-gray-500">{item.warranty}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {PRODUCT_CATALOG.slice(0, 8).map(item => (
                <button key={item.sku} type="button" onClick={() => selectProduct(item)}
                  className={`rounded-full border px-3 py-1.5 font-mono text-xs transition ${productSku === item.sku ? 'border-[#00ff88]/60 bg-[#00ff88]/10 text-[#00ff88]' : 'border-white/10 text-gray-400 hover:border-[#00d4ff]/40 hover:text-[#00d4ff]'}`}>
                  {item.sku}
                </button>
              ))}
            </div>
            {errors.product && <p className="mt-3 text-sm text-rose-300">{errors.product}</p>}
            {chosenProduct && (
              <div className="mt-4 flex flex-col overflow-hidden rounded-2xl border border-[#00ff88]/30 bg-[#0b0f17] shadow-[0_0_24px_#00ff8812] sm:flex-row">
                <img src={chosenProduct.image} alt={chosenProduct.name} className="h-48 w-full object-cover sm:h-40 sm:w-56" />
                <div className="flex flex-1 flex-col justify-center p-4">
                  <span className="font-mono text-xs font-bold text-[#00d4ff]">{chosenProduct.sku}</span>
                  <h3 className="mt-1 text-lg font-bold text-white">{chosenProduct.name}</h3>
                  <p className="mt-2 text-sm text-gray-400">Giá tham khảo: <span className="text-[#00ff88]">{chosenProduct.price}</span></p>
                  <p className="mt-1 text-sm text-gray-400">Bảo hành: <span className="text-gray-200">{chosenProduct.warranty}</span></p>
                  <button type="button" onClick={() => { setProductSku(''); setProductQuery(''); setShowProductSuggestions(true); }}
                    className="mt-3 self-start text-xs font-semibold text-[#00d4ff] hover:text-[#00ff88]">Đổi mã sản phẩm</button>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#00d4ff]/15 bg-[#141b26] p-5 sm:p-6">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-white">02 · Danh mục lỗi &amp; mức độ ưu tiên</h2>
              <p className="mt-1 text-sm text-gray-500">Mức ưu tiên giúp chúng tôi sắp xếp thứ tự phản hồi phù hợp.</p>
            </div>
            <h3 className="mb-2 text-sm font-semibold text-gray-300">Danh mục lỗi</h3>
            {categoriesLoading ? <p className="text-sm text-gray-500">Đang tải danh mục...</p> : categories.length ? (
              <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {categories.map((category, index) => (
                  <button key={category.category_id} type="button" onClick={() => { setCategoryId(String(category.category_id)); setErrors(current => ({ ...current, category: '' })); }}
                    className={`rounded-xl border px-3 py-3 text-left text-sm transition-all ${String(category.category_id) === String(categoryId) ? 'border-[#00ff88] bg-[#00ff88]/[0.08] text-[#00ff88] shadow-[0_0_14px_#00ff8818]' : 'border-white/[0.08] bg-[#0b0f17] text-gray-300 hover:border-white/20'}`}>
                    <span className="mr-2">{CATEGORY_ICONS[index % CATEGORY_ICONS.length]}</span>{category.name}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mb-5 rounded-xl border border-white/[0.07] bg-[#0b0f17] p-3 text-sm text-gray-500">
                {categoryError || 'Chưa có danh mục. Ticket sẽ được gửi ở trạng thái chưa phân loại.'}
              </p>
            )}
            {errors.category && <p className="mb-3 text-sm text-rose-300">{errors.category}</p>}

            <h3 className="mb-2 text-sm font-semibold text-gray-300">Mức độ ưu tiên</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PRIORITIES.map(item => (
                <button key={item.value} type="button" onClick={() => setPriority(item.value)}
                  className={`rounded-xl border p-3 text-left transition-all ${priority === item.value ? 'bg-white/[0.04] shadow-[0_0_18px_var(--priority-glow)]' : 'border-white/[0.08] bg-[#0b0f17] hover:border-white/20'}`}
                  style={{ borderColor: priority === item.value ? item.color : undefined, '--priority-glow': `${item.color}22` }}>
                  <span className="font-semibold" style={{ color: priority === item.value ? item.color : '#e5e7eb' }}>{item.icon} {item.label}</span>
                  <span className="mt-1 block text-xs text-gray-500">{item.description}</span>
                </button>
              ))}
            </div>
            {errors.priority && <p className="mt-3 text-sm text-rose-300">{errors.priority}</p>}
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-[#141b26] p-5 sm:p-6">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-white">03 · Thông tin chi tiết</h2>
              <p className="mt-1 text-sm text-gray-500">Mô tả triệu chứng, thời điểm xảy ra và các bước bạn đã thử.</p>
            </div>
            <label htmlFor="ticket-title" className="mb-2 block text-sm font-semibold text-gray-300">Tiêu đề lỗi <span className="text-rose-400">*</span></label>
            <input id="ticket-title" value={title} maxLength={200} onChange={event => { setTitle(event.target.value); setErrors(current => ({ ...current, title: '' })); }}
              placeholder="Ví dụ: PC Gaming RTX 5060 tự tắt khi chơi game" className="mb-1 w-full rounded-xl border border-white/10 bg-[#0b0f17] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-[#00ff88]/60" />
            <div className="mb-4 flex justify-between text-xs text-gray-600"><span>Tối thiểu 5 ký tự, không chỉ lặp một ký tự.</span><span>{title.length}/200</span></div>
            {errors.title && <p className="mb-3 text-sm text-rose-300">{errors.title}</p>}

            <label htmlFor="ticket-description" className="mb-2 block text-sm font-semibold text-gray-300">Mô tả chi tiết <span className="text-rose-400">*</span></label>
            <textarea id="ticket-description" rows={6} maxLength={10000} value={description} onChange={event => { setDescription(event.target.value); setErrors(current => ({ ...current, description: '' })); }}
              placeholder={'Gợi ý: Thiết bị nào gặp lỗi? Lỗi xuất hiện khi nào? Có thông báo/âm thanh/mã lỗi gì? Bạn đã thử cách nào?\nVí dụ: Máy tự tắt sau khoảng 10 phút chơi game, quạt GPU quay lớn và màn hình báo mất tín hiệu.'}
              className="w-full resize-y rounded-xl border border-white/10 bg-[#0b0f17] px-4 py-3 text-sm leading-relaxed text-white outline-none placeholder:text-gray-600 focus:border-[#00d4ff]/60" />
            <div className="mb-1 flex justify-between text-xs text-gray-600"><span>{attachments.length ? 'Có thể mô tả ngắn hơn khi đã đính kèm minh chứng.' : 'Cần ít nhất 10 ký tự nếu chưa có minh chứng.'}</span><span>{description.length}/10000</span></div>
            {errors.description && <p className="mt-2 text-sm text-rose-300">{errors.description}</p>}
            <div className="mt-4 rounded-xl border border-[#00d4ff]/20 bg-[#0b0f17] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <AIModelSelector value={aiModel} onChange={setAiModel} />
                <button type="button" onClick={handleAIClassify} disabled={classifying || categoriesLoading || !description.trim()}
                  className="rounded-lg border border-[#00d4ff]/40 px-4 py-2.5 text-sm font-semibold text-[#67e8f9] transition hover:bg-[#00d4ff]/10 disabled:cursor-not-allowed disabled:opacity-50">
                  {classifying ? '⏳ Đang phân tích...' : '✨ AI Phân tích & Tự động điền'}
                </button>
              </div>
              {aiError && <p role="alert" className="mt-3 text-sm text-rose-300">{aiError}</p>}
              {aiSummary && <p className="mt-3 text-sm text-gray-300">{aiSummary}</p>}
              {aiTips.length > 0 && (
                <div className="mt-3 text-sm text-gray-300">
                  <p className="mb-1 font-semibold text-[#00ff88]">Gợi ý tự kiểm tra nhanh · {aiModelName}</p>
                  <ul className="list-disc space-y-1 pl-5">{aiTips.map((tip, index) => <li key={`${index}-${tip}`}>{tip}</li>)}</ul>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-[#00d4ff]/15 bg-[#141b26] p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-bold text-white">04 · Minh chứng sản phẩm hỏng hóc</h2>
            <ImageVideoAttachments attachments={attachments} setAttachments={setAttachments} />
          </section>

          {errors.submit && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/5 p-3 text-sm text-rose-300">{errors.submit}</p>}
          <div className="flex flex-wrap justify-between gap-3 pb-8">
            <button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-white/10 px-5 py-3 text-sm text-gray-300 hover:bg-white/5">← Quay lại</button>
            <button type="submit" disabled={submitting} className="rounded-xl bg-gradient-to-r from-[#00ff88] to-[#00d4ff] px-7 py-3 text-sm font-extrabold text-[#0b0f17] shadow-[0_0_22px_#00ff8830] disabled:cursor-wait disabled:opacity-50">
              {submitting ? 'Đang gửi ticket...' : 'Gửi Ticket Hỗ Trợ →'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
