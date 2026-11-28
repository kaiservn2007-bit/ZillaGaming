const axios = require('axios');

const STRICT_DOMAIN_POLICY = 'QUY TẮC TUYỆT ĐỐI (STRICT DOMAIN POLICY): Bạn CHỈ là trợ lý CSKH và kỹ thuật của cửa hàng ZillaGaming. Nếu người dùng hỏi bất kỳ câu hỏi nào không liên quan đến ZillaGaming, thiết bị gaming, phần cứng/phần mềm máy tính, console, bảo hành, sửa chữa hoặc ticket hỗ trợ (ví dụ: hỏi định nghĩa từ ngữ đời thường như "kính là gì", thời tiết, nấu ăn, toán học, chính trị, giải trí ngoài lề...), bạn BẮT BUỘC phải từ chối lịch sự, TUYỆT ĐỐI KHÔNG trả lời hay giải thích nội dung ngoài lề đó, và nhẹ nhàng hướng người dùng quay lại các dịch vụ hỗ trợ của ZillaGaming.';

const OUT_OF_SCOPE_RESPONSE = 'Xin lỗi bạn, tôi là **Trợ lý AI chuyên biệt của ZillaGaming** nên chỉ hỗ trợ các vấn đề liên quan đến cửa hàng như:\n• Tư vấn sản phẩm & cấu hình (PC Gaming, PS5, Xbox, Gear, Linh kiện)\n• Chẩn đoán & hướng dẫn khắc phục lỗi kỹ thuật thiết bị\n• Tra cứu chính sách bảo hành, đổi trả & hỗ trợ Ticket\n• Đặt lịch mang thiết bị qua Shop hoặc điều phối Kỹ thuật viên tận nơi\n\nBạn đang cần hỗ trợ về sản phẩm hay sự cố kỹ thuật nào của ZillaGaming không? Hãy cho tôi biết nhé!';

function isRelevantToZillaGaming(message, conversationHistory = []) {
  const text = String(message || '').toLowerCase().trim();
  if (!text) return true;

  const historyText = Array.isArray(conversationHistory)
    ? conversationHistory.map(item => typeof item === 'string'
      ? item
      : `${item?.content || ''} ${item?.role || ''} ${item?.title || ''} ${item?.description || ''} ${item?.product || ''} ${item?.category || ''} ${item?.status || ''}`).join(' ').toLowerCase()
    : typeof conversationHistory === 'object'
      ? `${conversationHistory.title || ''} ${conversationHistory.description || ''} ${conversationHistory.product || ''} ${conversationHistory.category || ''} ${conversationHistory.status || ''}`.toLowerCase()
      : String(conversationHistory || '').toLowerCase();

  if (/^(?:xin\s*)?(?:chào|hello|hi|hey|alo)(?:\s*[.!]*)?$|^(?:cảm ơn|thanks|thank you|ok|okay|oke|được|tạm biệt|bye|goodbye)[!.\s]*$/i.test(text)) return true;

  const explicitOutOfScope = /(?:kính\s+(?:là|nghĩa là|định nghĩa)|con\s+mèo\s+(?:là|nghĩa là)|giải\s+(?:toán|bài\s*tập)|thời\s*tiết|nấu\s*(?:ăn|món)|lịch\s*sử|viết\s*(?:thơ|bài thơ)|bóng\s*đá|chính\s*trị|tôn\s*giáo|giải\s*trí\s*(?:ngoài|khác)|đời\s*sống\s*chung|câu\s*chuyện\s*phim|ngôi\s*sao|hoàng\s*đạo)/i.test(text);
  const genericDefinition = /(?:là\s*gì|nghĩa\s*là\s*gì|định\s*nghĩa|giải\s*thích\s*khái\s*niệm)/i.test(text);
  if (explicitOutOfScope) return false;

  const inScope = /(?:zillagaming|zilla|pc(?:\s+gaming)?|laptop|màn\s*hình|monitor|chuột|mouse|bàn\s*phím|keyboard|tai\s*nghe|headset|ps5|playstation|xbox|tay\s*cầm|controller|cpu|gpu|vga|rtx|ram|ssd|hdd|mainboard|main\s*board|psu|nguồn|tản\s*nhiệt|fan|kính\s*cường\s*lực|kính\s*vr|logitech\s*g\s*hub|razer\s*synapse|windows|driver|fps|lag|mất\s*kết\s*nối|sọc\s*màn\s*hình|bảo\s*hành|đổi\s*trả|sửa\s*chữa|đơn\s*hàng|thanh\s*toán|hóa\s*đơn|hoàn\s*tiền|tài\s*khoản|ticket|lịch\s*(?:hẹn|mang)|kỹ\s*thuật\s*viên|showroom|shop|linh\s*kiện|gear|cấu\s*hình|nâng\s*cấp|sự\s*cố|lỗi|hỏng|không\s*(?:lên|hoạt|nhận|kết|chạy))/i.test(text);
  if (inScope) return true;

  if (/\b(?:ticket|bảo hành|sửa chữa|lỗi|hỏng|gaming|console|pc|laptop|driver|màn hình|linh kiện|sọc màn hình|ps5|xbox)\b/i.test(historyText)) {
    if (!explicitOutOfScope) return true;
  }

  return false;
}

const MODEL_CONFIG = {
  'gpt-4o': { label: 'GPT-4o • Kỹ sư Phần cứng Zilla', model: 'gpt-4o', style: 'hardware' },
  'claude-3-5-sonnet': { label: 'Claude 3.5 • Chuyên viên Bảo hành & CSKH', model: 'claude-3-5-sonnet-20241022', style: 'service' },
  'gemini-1.5-pro': { label: 'Gemini 1.5 Pro • Chuyên gia Giải pháp & Tương thích', model: 'gemini-1.5-pro', style: 'solution' },
  'deepseek-r1': { label: 'DeepSeek R1 • Chẩn đoán Nhanh (Quick-Fix)', model: 'deepseek-reasoner', style: 'quick' },
};

const MODEL_OPTIONS = [
  { id: 'auto', label: 'Tự động chọn model', model: null },
  ...Object.entries(MODEL_CONFIG).map(([id, config]) => ({
    id,
    label: config.label,
    model: config.model,
  })),
];

const MODEL_PERSONAS = {
  'gpt-4o': {
    system: 'Bạn là chuyên gia phần cứng ZillaGaming. Mọi câu trả lời phải bằng tiếng Việt, có xuống dòng, đúng ba mục in đậm: **📌 1. Tóm tắt & Nhận định nhanh:**, **🛠️ 2. Hướng dẫn thao tác từng bước (Step-by-step):**, **🚀 3. Đề xuất hỗ trợ tiếp theo:**. Mục 1 ngắn gọn; mục 2 có đúng ít nhất 3 bước đánh số Bước 1, Bước 2, Bước 3 với thao tác an toàn, cụ thể; mục 3 mời khách dùng điều phối kỹ thuật viên tận nơi hoặc đặt lịch mang máy qua Shop. Không trả lời chung chung hoặc gom thành một khối. Với bảo hành, nêu rõ chính sách ZillaGaming: bảo hành chính hãng 12–36 tháng tùy sản phẩm, lỗi đủ điều kiện được 1-đổi-1 trong 30 ngày đầu, hỗ trợ kỹ thuật tận nơi tại TP.HCM và tại hệ thống Showroom ZillaGaming. Không suy diễn thêm điều kiện cụ thể. Phân biệt giả thuyết và kết luận; không hướng dẫn mở bộ nguồn hay đo điện áp nguy hiểm.',
    temperature: 0.3,
    style: 'hardware',
  },
  'claude-3-5-sonnet': {
    system: 'Bạn là chuyên viên Bảo hành & CSKH ZillaGaming tận tâm. Mọi câu trả lời phải bằng tiếng Việt, xuống dòng, đúng ba mục in đậm: **📌 1. Tóm tắt & Nhận định nhanh:**, **🛠️ 2. Hướng dẫn thao tác từng bước (Step-by-step):**, **🚀 3. Đề xuất hỗ trợ tiếp theo:**. Mục 2 có ít nhất 3 bước được đánh số Bước 1, Bước 2, Bước 3; hướng dẫn cụ thể, thân thiện. Với bảo hành, nêu rõ bảo hành chính hãng 12–36 tháng tùy sản phẩm, lỗi đủ điều kiện được 1-đổi-1 trong 30 ngày đầu, hỗ trợ kỹ thuật tận nơi tại TP.HCM và tại hệ thống Showroom ZillaGaming. Nói rõ cần kiểm tra điều kiện thực tế trước khi xác nhận quyền lợi. Không trả lời chung chung. Mời khách chọn điều phối kỹ thuật viên tận nơi hoặc đặt lịch mang qua Shop.',
    temperature: 0.65,
    style: 'service',
  },
  'gemini-1.5-pro': {
    system: 'Bạn là chuyên gia Giải pháp & Tương thích ZillaGaming. Mọi câu trả lời bằng tiếng Việt, có xuống dòng, theo đúng ba mục in đậm: **📌 1. Tóm tắt & Nhận định nhanh:**, **🛠️ 2. Hướng dẫn thao tác từng bước (Step-by-step):**, **🚀 3. Đề xuất hỗ trợ tiếp theo:**. Nêu nhận định ngắn; mục 2 có ít nhất 3 bước đánh số Bước 1, Bước 2, Bước 3, cụ thể và an toàn; mục 3 mời khách dùng điều phối kỹ thuật viên tận nơi hoặc đặt lịch mang qua Shop. Không bịa thông số/giá, không trả lời chung chung; phân biệt dữ kiện với giả thuyết.',
    temperature: 0.55,
    style: 'solution',
  },
  'deepseek-r1': {
    system: 'Bạn là trợ lý chẩn đoán nhanh ZillaGaming. Mọi câu trả lời phải bằng tiếng Việt, có xuống dòng và đúng ba mục in đậm: **📌 1. Tóm tắt & Nhận định nhanh:**, **🛠️ 2. Hướng dẫn thao tác từng bước (Step-by-step):**, **🚀 3. Đề xuất hỗ trợ tiếp theo:**. Mục 2 có ít nhất 3 bước đánh số Bước 1, Bước 2, Bước 3, ngắn gọn nhưng cụ thể và an toàn. Mục 3 mời khách đặt lịch kỹ thuật viên tận nơi hoặc mang qua Shop. Không trả lời chung chung, không suy đoán tỷ lệ lỗi.',
    temperature: 0.2,
    style: 'quick',
  },
};

const PRODUCT_GUIDANCE = [
  { match: /ps5|playstation/i, product: 'PS5/đường HDMI', tips: ['Kiểm tra HDMI và chọn đúng cổng vào trên TV.', 'Tắt hoàn toàn máy, rút nguồn khoảng 60 giây rồi kết nối lại.', 'Thử cáp HDMI hoặc màn hình khác; tránh rút nguồn khi đèn máy còn sáng.'] },
  { match: /xbox/i, product: 'Xbox Series X', tips: ['Kiểm tra dây nguồn và ổ cắm trực tiếp.', 'Khởi động lại hoàn toàn máy rồi thử một cổng HDMI khác.', 'Kiểm tra khe tản nhiệt không bị che và máy không quá nóng.'] },
  { match: /asus|rog|màn hình|monitor|display/i, product: 'màn hình', tips: ['Thử cáp và cổng kết nối khác, đồng thời kiểm tra nguồn tín hiệu đang chọn.', 'Đặt lại tần số quét về mức màn hình hỗ trợ.', 'Ngắt nguồn màn hình khoảng một phút trước khi bật lại.'] },
  { match: /logitech|chuột|mouse|usb/i, product: 'chuột/cổng USB', tips: ['Cắm trực tiếp vào cổng USB khác, không qua hub.', 'Thử thiết bị trên máy khác để phân biệt lỗi cổng và thiết bị.', 'Với thiết bị không dây, kiểm tra pin và cắm lại đầu thu USB.'] },
  { match: /razer|bàn phím|keyboard/i, product: 'bàn phím', tips: ['Thử cổng USB khác và kiểm tra dây/cổng kết nối.', 'Khởi động lại máy, sau đó kiểm tra thiết bị trong Device Manager.', 'Nếu có thể, thử bàn phím trên máy tính khác.'] },
  { match: /steelseries|tai nghe|headset|audio|âm thanh/i, product: 'tai nghe/âm thanh', tips: ['Kiểm tra đúng thiết bị đầu ra âm thanh trong cài đặt hệ thống.', 'Thử cổng USB/jack khác và kiểm tra âm lượng trên cả thiết bị lẫn máy tính.', 'Ngắt kết nối rồi kết nối lại dongle hoặc bộ thu.'] },
  { match: /pc|gpu|vga|card màn hình|máy tính|gaming/i, product: 'PC Gaming', tips: ['Kiểm tra dây nguồn và cáp màn hình đã cắm chắc.', 'Quan sát nhiệt độ và bảo đảm khe thông gió không bị che.', 'Không mở bộ nguồn; nếu có mùi khét hoặc tiếng bất thường, ngắt điện và liên hệ kỹ thuật.'] },
];

function envKey(name) {
  return process.env[name]?.trim() || '';
}

function getProviderRoutes(model) {
  const routes = {
    'gpt-4o': [
      ['OPENAI_API_KEY', 'openai', 'gpt-4o'],
      ['OPENROUTER_API_KEY', 'openrouter', 'openai/gpt-4o'],
      ['GROQ_API_KEY', 'groq', 'llama-3.3-70b-versatile'],
      ['DEEPSEEK_API_KEY', 'deepseek', 'deepseek-chat'],
    ],
    'claude-3-5-sonnet': [
      ['ANTHROPIC_API_KEY', 'anthropic', 'claude-3-5-sonnet-20241022'],
      ['OPENROUTER_API_KEY', 'openrouter', 'anthropic/claude-3.5-sonnet'],
      ['GROQ_API_KEY', 'groq', 'llama-3.3-70b-versatile'],
      ['OPENAI_API_KEY', 'openai', 'gpt-4o'],
    ],
    'gemini-1.5-pro': [
      ['GEMINI_API_KEY', 'gemini', 'gemini-1.5-pro'],
      ['OPENROUTER_API_KEY', 'openrouter', 'google/gemini-1.5-pro'],
      ['GROQ_API_KEY', 'groq', 'llama-3.3-70b-versatile'],
      ['OPENAI_API_KEY', 'openai', 'gpt-4o'],
    ],
    'deepseek-r1': [
      ['DEEPSEEK_API_KEY', 'deepseek', 'deepseek-reasoner'],
      ['OPENROUTER_API_KEY', 'openrouter', 'deepseek/deepseek-r1'],
      ['GROQ_API_KEY', 'groq', 'deepseek-r1-distill-llama-70b'],
      ['OPENAI_API_KEY', 'openai', 'gpt-4o'],
    ],
  };
  return (routes[model] || []).flatMap(([key, provider, modelName]) => {
    const apiKey = envKey(key);
    return apiKey ? [{ apiKey, provider, modelName, key }] : [];
  });
}

function resolveProvider(model) {
  return getProviderRoutes(model)[0] || null;
}

function getAutoModel() {
  if (envKey('OPENAI_API_KEY')) return 'gpt-4o';
  if (envKey('GEMINI_API_KEY')) return 'gemini-1.5-pro';
  if (envKey('ANTHROPIC_API_KEY')) return 'claude-3-5-sonnet';
  if (envKey('DEEPSEEK_API_KEY') || envKey('OPENROUTER_API_KEY')) return 'deepseek-r1';
  return 'gpt-4o';
}

function normalizeModel(model) {
  const value = typeof model === 'string' ? model.trim().toLowerCase() : '';
  const aliases = {
    gpt: 'gpt-4o',
    openai: 'gpt-4o',
    'gpt-4o-mini': 'gpt-4o',
    claude: 'claude-3-5-sonnet',
    'claude-3.5-sonnet': 'claude-3-5-sonnet',
    warranty: 'claude-3-5-sonnet',
    gemini: 'gemini-1.5-pro',
    'gemini-1.5-pro-latest': 'gemini-1.5-pro',
    product: 'gemini-1.5-pro',
    deepseek: 'deepseek-r1',
    'deepseek-reasoner': 'deepseek-r1',
    'deepseek-chat': 'deepseek-r1',
    quick: 'deepseek-r1',
    hardware: 'gpt-4o',
  };
  const normalized = aliases[value] || value;
  return MODEL_CONFIG[normalized] ? normalized : 'auto';
}

function getModelList() {
  return MODEL_OPTIONS.map(option => ({
    ...option,
    configured: option.id === 'auto' || Boolean(resolveProvider(option.id)),
    ready: option.id === 'auto' || Boolean(resolveProvider(option.id)),
  }));
}

function classifyLocally({ subject, description, productName }) {
  const text = `${subject} ${description} ${productName}`.toLowerCase();
  const category = /bảo hành|đổi trả|sửa chữa|warranty/.test(text)
    ? 'warranty'
    : /thanh toán|hóa đơn|hoàn tiền|payment|đơn hàng/.test(text)
      ? 'payment'
      : /lỗi|không|hỏng|không nhận|mất tín hiệu|nóng|treo|crash|technical|chập chờn/.test(text)
        ? 'technical'
        : 'other';
  const priority = /khét|cháy|tia lửa|không thể sử dụng|ngừng hoạt động|mất dữ liệu|nguy hiểm/.test(text)
    ? 'urgent'
    : /không lên|không hoạt động|liên tục|hoàn toàn|không nhận/.test(text)
      ? 'high'
      : /chập chờn|ảnh hưởng|lỗi/.test(text)
        ? 'normal'
        : 'low';
  const guidance = PRODUCT_GUIDANCE.find(item => item.match.test(text));
  return {
    category,
    priority,
    summary: `${subject.trim() || 'Sự cố thiết bị'}${productName ? ` — ${productName}` : ''}: ${description.trim().slice(0, 180)}`,
    quickTips: guidance?.tips || ['Khởi động lại thiết bị và kiểm tra kết nối.', 'Thử cáp/cổng tương thích khác.', 'Ghi lại mã lỗi và thời điểm phát sinh.'],
  };
}

function diagnoseLocally(ticket, comments, persona) {
  const prompt = `${ticket.title || ''}. ${ticket.description || ''}`;
  const guidance = PRODUCT_GUIDANCE.find(item => item.match.test(`${ticket.product || ''} ${prompt}`));
  const symptom = prompt.slice(0, 240);
  const product = guidance?.product || ticket.product || 'thiết bị gaming';
  const basicSteps = guidance?.tips || [
    'Kiểm tra nguồn và cáp kết nối; thử cổng/cáp tương thích đã biết hoạt động.',
    'Khởi động lại thiết bị và ghi lại mã lỗi/đèn báo.',
    'Thử trên cấu hình khác nếu có; không mở bộ nguồn hoặc thao tác điện nguy hiểm.',
  ];

  if (persona.style === 'hardware') {
    return {
      diagnosis: `**Phân tích phần cứng — ${product}**\n\nTriệu chứng: “${symptom}”. Có thể liên quan tiếp xúc/cáp/cổng tín hiệu, driver/IRQ hoặc linh kiện (IC nguồn, sensor/switch tùy thiết bị); đây là giả thuyết, chưa phải kết luận đo kiểm.\n\n1. ${basicSteps[0]}\n2. ${basicSteps[1]}\n3. ${basicSteps[2]}\n\nNếu lỗi vẫn tái hiện với cáp/nguồn/cấu hình đã biết tốt, kỹ thuật viên nên kiểm tra bo mạch và đường tín hiệu.`,
      steps: basicSteps,
      responseDraft: `Chào bạn, bên mình đã ghi nhận lỗi trên ${product}. Bạn vui lòng thử cáp/cổng khác và gửi lại mã lỗi hoặc đèn báo; nếu hiện tượng vẫn còn, kỹ thuật viên sẽ kiểm tra đường tín hiệu và bo mạch.`,
    };
  }
  if (persona.style === 'service') {
    return {
      diagnosis: `**📌 1. Tóm tắt & Nhận định nhanh:**\nRất tiếc vì sự bất tiện này. ZillaGaming áp dụng bảo hành chính hãng 12–36 tháng tùy sản phẩm; lỗi đủ điều kiện được 1-đổi-1 trong 30 ngày đầu. Cần kiểm tra sản phẩm và chứng từ để xác nhận trường hợp cụ thể.\n\n**🛠️ 2. Hướng dẫn thao tác từng bước (Step-by-step):**\n1. Bước 1: Ghi lại model/SKU, ngày mua và mã đơn hàng.\n2. Bước 2: Chụp ảnh serial, hóa đơn và tình trạng lỗi nếu an toàn.\n3. Bước 3: Sao lưu dữ liệu cần thiết trước khi bàn giao thiết bị.`,
      steps: ['Gửi mã đơn, model/SKU, ngày mua và ảnh serial/hóa đơn.', 'Chọn mang thiết bị đến showroom hoặc yêu cầu kỹ thuật viên đến tận nơi; nhân viên xác nhận lịch trước.', 'Sau khi kiểm tra, ZillaGaming thông báo phương án và thời gian xử lý áp dụng cho trường hợp này.'],
      responseDraft: 'ZillaGaming áp dụng bảo hành chính hãng 12–36 tháng tùy sản phẩm và 1-đổi-1 trong 30 ngày đầu nếu đủ điều kiện. Bạn có thể đặt lịch kỹ thuật viên tận nơi tại TP.HCM hoặc mang sản phẩm đến hệ thống Showroom ZillaGaming để được kiểm tra.',
    };
  }
  if (persona.style === 'solution') {
    return {
      diagnosis: `**Phân tích tương thích:** “${symptom}”. Cần đối chiếu model ${product}, hệ điều hành, cấu hình máy và phiên bản driver trước khi kết luận có xung đột; hiện chưa đủ dữ liệu để khẳng định linh kiện hỏng.`,
      steps: [
        `Phương án A — Tự khắc phục phần mềm: xác nhận driver/hệ điều hành tương thích với ${product}, cài bản chính thức đúng model và thử lại với cổng/cáp phù hợp.`,
        'Phương án B — Bảo hành/nâng cấp: nếu lỗi vẫn xảy ra khi đã cô lập phần mềm, kiểm tra điều kiện bảo hành hoặc cân nhắc thiết bị tương đương có chuẩn kết nối ổn định hơn.',
        'Dùng bền: giữ firmware/driver ổn định, tránh cáp chuyển không rõ chuẩn và bảo đảm thông thoáng/tản nhiệt.',
      ],
      responseDraft: 'Để chọn đúng phương án, bạn cho mình xin model thiết bị, hệ điều hành và cấu hình hiện tại nhé. Mình sẽ kiểm tra tương thích phần mềm trước; nếu vẫn lỗi, ta đối chiếu bảo hành hoặc thiết bị thay thế tương thích.',
    };
  }
  const steps = basicSteps.slice(0, 3);
  return {
    diagnosis: `**📌 1. Tóm tắt & Nhận định nhanh:**\nTriệu chứng “${symptom}” cần được khoanh vùng; hiện chưa có đủ dữ liệu để kết luận linh kiện nào hỏng.${comments.length ? ` AI đã tham khảo ${comments.length} trao đổi trong ticket.` : ''}\n\n**🛠️ 2. Hướng dẫn thao tác từng bước (Step-by-step):**\n${steps.map((step, index) => `${index + 1}. Bước ${index + 1}: ${step}`).join('\n')}\n\n**🚀 3. Đề xuất hỗ trợ tiếp theo:**\nNếu lỗi vẫn tiếp diễn, hãy đặt lịch kỹ thuật viên tận nơi tại TP.HCM hoặc mang sản phẩm đến Showroom ZillaGaming để kiểm tra.`,
    steps,
    responseDraft: 'Bạn hãy thử lại cáp/cổng phù hợp và ghi lại mã lỗi. Nếu sự cố còn tiếp diễn, ZillaGaming có thể điều phối kỹ thuật viên đến tận nơi hoặc đặt lịch nhận máy tại Shop.',
  };
}

function formatChatResponse(value, latestMessage, context = {}) {
  const answer = String(value || '').trim();
  const headings = [
    '📌 1. Tóm tắt & Nhận định nhanh:',
    '🛠️ 2. Hướng dẫn thao tác từng bước (Step-by-step):',
    '🚀 3. Đề xuất hỗ trợ tiếp theo:',
  ];
  const warranty = /bảo hành|đổi mới|đổi trả/i.test(`${latestMessage} ${context.title || ''}`);
  if (headings.every(heading => answer.includes(heading))) {
    if (!warranty) return answer;
    const policyDetails = [
      !/12\s*[–-]\s*36 tháng/i.test(answer) && 'Bảo hành chính hãng 12–36 tháng tùy sản phẩm.',
      !/1\s*[-–]\s*đổi\s*[-–]\s*1|1 đổi 1/i.test(answer) && 'Lỗi đủ điều kiện được 1-đổi-1 trong 30 ngày đầu.',
      !/tận nơi tại TP\.?HCM|Showroom ZillaGaming/i.test(answer) && 'Hỗ trợ kỹ thuật tận nơi tại TP.HCM và tại hệ thống Showroom ZillaGaming.',
    ].filter(Boolean);
    return policyDetails.length
      ? answer.replace(headings[0], `${headings[0]}\n${policyDetails.join(' ')}`)
      : answer;
  }
  const productText = `${context.product || ''} ${context.title || ''} ${context.description || ''} ${latestMessage}`;
  const guidance = PRODUCT_GUIDANCE.find(item => item.match.test(productText));
  const sourceLines = answer.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const suggestedSteps = sourceLines
    .filter(line => /^(?:[-*]\s*)?(?:\d+[.)]|bước\s*\d+)/i.test(line))
    .map(line => line.replace(/^(?:[-*]\s*)?(?:(?:\d+[.)]\s*)?bước\s*\d+[:.)-]?\s*|\d+[.)]\s*)/i, '').trim())
    .filter(Boolean)
    .slice(0, 3);
  const steps = suggestedSteps.length >= 3
    ? suggestedSteps
    : (guidance?.tips || [
      'Kiểm tra lại nguồn điện và các dây/cổng kết nối bên ngoài; không tháo thiết bị.',
      'Khởi động lại thiết bị theo cách thông thường và ghi lại đèn báo hoặc mã lỗi.',
      'Nếu có thể, thử một cáp/cổng tương thích khác đã biết đang hoạt động tốt.',
    ]);
  const summary = sourceLines.filter(line => !/^(?:[-*]\s*)?(?:\d+[.)]|bước\s*\d+)/i.test(line)).join(' ').slice(0, 900)
    || `Zilla AI đã tiếp nhận câu hỏi: “${latestMessage.slice(0, 180)}”.`;
  const warrantyPolicy = warranty
    ? [
      !/12\s*[–-]\s*36 tháng/i.test(answer) && 'ZillaGaming áp dụng bảo hành chính hãng 12–36 tháng tùy sản phẩm.',
      !/1\s*[-–]\s*đổi\s*[-–]\s*1|1 đổi 1/i.test(answer) && 'Lỗi đủ điều kiện được 1-đổi-1 trong 30 ngày đầu.',
      !/tận nơi tại TP\.?HCM|Showroom ZillaGaming/i.test(answer) && 'Hỗ trợ kỹ thuật tận nơi tại TP.HCM và tại hệ thống Showroom ZillaGaming.',
    ].filter(Boolean).join(' ')
    : '';
  return `**${headings[0]}**\n${warrantyPolicy ? `${warrantyPolicy}\n` : ''}${summary}\n\n**${headings[1]}**\n${steps.map((step, index) => `${index + 1}. Bước ${index + 1}: ${step}`).join('\n')}\n\n**${headings[2]}**\nNếu các bước trên chưa khắc phục được, hãy dùng nút điều phối kỹ thuật viên tận nơi hoặc đặt lịch mang sản phẩm qua Shop ngay bên dưới.`;
}

function chatLocally(messages, persona, context = {}) {
  const latest = messages.filter(message => message.role === 'user').at(-1)?.content || '';
  const contextText = `${context.title || ''} ${context.product || ''} ${context.description || ''}`;
  const guidance = PRODUCT_GUIDANCE.find(item => item.match.test(`${latest} ${contextText}`));
  const product = guidance?.product || 'thiết bị';
  const steps = guidance?.tips || [
    'Kiểm tra nguồn và các dây kết nối bên ngoài.',
    'Khởi động lại thiết bị rồi ghi lại mã lỗi hoặc đèn báo.',
    'Thử cáp/cổng tương thích khác nếu có; không tự tháo thiết bị.',
  ];
  const ticketLabel = context.title ? ` Ticket “${context.title}” đang được xử lý với mô tả: ${context.description || 'chưa có mô tả thêm'}.` : '';
  const warranty = /bảo hành|đổi mới|đổi trả/i.test(latest);
  const summary = warranty
    ? `ZillaGaming áp dụng bảo hành chính hãng 12–36 tháng tùy sản phẩm; lỗi đủ điều kiện được 1-đổi-1 trong 30 ngày đầu. Cần đối chiếu sản phẩm và chứng từ để xác nhận quyền lợi cụ thể.${ticketLabel}`
    : `Zilla AI đã ghi nhận câu hỏi “${latest.slice(0, 180)}”${product !== 'thiết bị' ? ` về ${product}` : ''}. Đây là các bước kiểm tra ban đầu an toàn.${ticketLabel}`;
  return `${summary}\n\n${steps.map((step, index) => `${index + 1}. Bước ${index + 1}: ${step}`).join('\n')}`;
}

function parseJsonResponse(content) {
  const cleaned = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('Nhà cung cấp AI không trả về JSON hợp lệ.');
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function requestProvider(route, prompt, systemPrompt, temperature, jsonResponse = false) {
  if (route.provider === 'gemini') {
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/${route.modelName}:generateContent`,
      {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature, maxOutputTokens: 1200, ...(jsonResponse ? { responseMimeType: 'application/json' } : {}) },
      },
      { params: { key: route.apiKey }, timeout: 20000 }
    );
    return response.data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('') || '';
  }

  if (route.provider === 'anthropic') {
    const response = await axios.post('https://api.anthropic.com/v1/messages', {
      model: route.modelName,
      system: systemPrompt,
      messages: [{ role: 'user', content: prompt }],
      temperature,
      max_tokens: 1200,
    }, {
      headers: { 'x-api-key': route.apiKey, 'anthropic-version': '2023-06-01' },
      timeout: 20000,
    });
    return response.data.content?.map(part => part.text || '').join('') || '';
  }

  const baseURL = route.provider === 'groq'
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : route.provider === 'openrouter'
      ? 'https://openrouter.ai/api/v1/chat/completions'
      : route.provider === 'deepseek'
        ? 'https://api.deepseek.com/v1/chat/completions'
        : 'https://api.openai.com/v1/chat/completions';
  const isReasoningModel = route.modelName.includes('deepseek-r1') || route.modelName === 'deepseek-reasoner';
  const response = await axios.post(baseURL, {
    model: route.modelName,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt },
    ],
    ...(!isReasoningModel ? { temperature } : {}),
    max_tokens: isReasoningModel ? 4000 : 1200,
    ...(jsonResponse && !isReasoningModel ? { response_format: { type: 'json_object' } } : {}),
  }, {
    headers: {
      Authorization: `Bearer ${route.apiKey}`,
      ...(route.provider === 'openrouter' ? { 'HTTP-Referer': process.env.OPENROUTER_SITE_URL || 'http://localhost:5173', 'X-Title': 'ZillaGaming Support' } : {}),
    },
    timeout: 20000,
  });
  return response.data.choices?.[0]?.message?.content || '';
}

async function generate(preferredModel, prompt, localFallback, jsonResponse = false) {
  const normalized = normalizeModel(preferredModel);
  const model = normalized === 'auto' ? getAutoModel() : normalized;
  const routes = getProviderRoutes(model);
  const fallback = () => ({
    result: localFallback(MODEL_PERSONAS[model]),
    model,
    modelName: `${MODEL_CONFIG[model].label} • Chế độ hỗ trợ cục bộ`,
  });
  const guardedSystemPrompt = `${STRICT_DOMAIN_POLICY}\n\n${MODEL_PERSONAS[model].system}`;
  for (const route of routes) {
    try {
      const content = await requestProvider(route, prompt, guardedSystemPrompt, MODEL_PERSONAS[model].temperature, jsonResponse);
      if (!content.trim()) throw new Error('Nhà cung cấp AI trả về nội dung rỗng.');
      return {
        result: jsonResponse ? parseJsonResponse(content) : content.trim(),
        model,
        modelName: `${MODEL_CONFIG[model].label} • ${route.provider === 'openai' && model !== 'gpt-4o' ? 'GPT-4o dự phòng' : route.modelName}`,
      };
    } catch (error) {
      const message = error.response?.data?.error?.message || error.message;
      console.error(`AI route ${route.provider} for ${model} failed; trying the next configured key:`, message);
    }
  }
  return fallback();
}

async function classifyTicket(input) {
  const prompt = `Phân loại yêu cầu hỗ trợ ZillaGaming. Chỉ trả JSON thuần với đúng các khóa: category (technical|warranty|payment|other), priority (low|normal|high|urgent), summary (string), quickTips (mảng 2-4 chuỗi tiếng Việt). Không tự suy diễn thông tin chưa có.\nTiêu đề: ${input.subject}\nMô tả: ${input.description}\nSản phẩm: ${input.productName || 'Chưa nêu'}`;
  const response = await generate(input.preferredModel, prompt, () => classifyLocally(input), true);
  const result = response.result;
  return {
    category: ['technical', 'warranty', 'payment', 'other'].includes(result.category) ? result.category : 'other',
    priority: ['low', 'normal', 'high', 'urgent'].includes(result.priority) ? result.priority : 'normal',
    summary: typeof result.summary === 'string' ? result.summary : input.description.slice(0, 240),
    quickTips: Array.isArray(result.quickTips) ? result.quickTips.filter(tip => typeof tip === 'string').slice(0, 5) : [],
    model: response.model,
    modelName: response.modelName,
  };
}

async function diagnoseTicket(ticket, comments = [], preferredModel) {
  const prompt = `Phân tích ticket theo đúng persona của bạn. Trả JSON thuần gồm diagnosis (string tiếng Việt), steps (mảng 3-6 bước), responseDraft (mẫu phản hồi giúp khách xử lý vấn đề). Không suy diễn dữ kiện hoặc chính sách chưa được cung cấp.\nTicket: ${JSON.stringify(ticket)}\nTrao đổi gần đây: ${JSON.stringify(comments.slice(-10))}`;
  const response = await generate(preferredModel, prompt, persona => diagnoseLocally(ticket, comments, persona), true);
  const result = response.result;
  return {
    diagnosis: formatChatResponse(
      typeof result.diagnosis === 'string' ? result.diagnosis : 'Zilla AI đã nhận Ticket và sẽ hướng dẫn các bước kiểm tra an toàn.',
      `${ticket.title || ''} ${ticket.description || ''}`,
      ticket,
    ),
    steps: Array.isArray(result.steps) ? result.steps.filter(step => typeof step === 'string').slice(0, 8) : [],
    responseDraft: formatChatResponse(
      typeof result.responseDraft === 'string' ? result.responseDraft : '',
      `${ticket.title || ''} ${ticket.description || ''}`,
      ticket,
    ),
    model: response.model,
    modelName: response.modelName,
  };
}

async function chat(messages, preferredModel, context = {}) {
  const latest = messages.filter(message => message.role === 'user').at(-1)?.content || '';
  if (!isRelevantToZillaGaming(latest, [...messages, context])) {
    return {
      result: OUT_OF_SCOPE_RESPONSE,
      model: normalizeModel(preferredModel) === 'auto' ? getAutoModel() : normalizeModel(preferredModel),
      modelName: 'ZillaGaming Domain Guardrail',
    };
  }

  const contextSummary = context?.title
    ? `\nNgữ cảnh ticket hiện tại (dữ liệu tham khảo): ${JSON.stringify({
      title: context.title,
      description: context.description,
      product: context.product,
      category: context.category,
      status: context.status,
      comments: Array.isArray(context.comments) ? context.comments.slice(-10) : [],
    })}`
    : '';
  const prompt = messages.slice(-20)
    .map(message => `${message.role === 'assistant' ? 'Trợ lý' : 'Khách hàng'}: ${message.content}`)
    .join('\n')
    + contextSummary
    + '\nHãy trả lời câu hỏi mới nhất theo đúng ba mục bắt buộc trong hướng dẫn, dựa trên cả lịch sử chat và ngữ cảnh ticket nếu có.';
  const response = await generate(preferredModel, prompt, persona => chatLocally(messages, persona, context));
  return { ...response, result: formatChatResponse(response.result, latest, context) };
}

async function summarizeTicket(ticket, comments = [], preferredModel = 'gpt-4o') {
  const prompt = `Tóm tắt ticket hỗ trợ bằng tiếng Việt, phân biệt dữ kiện và giả thuyết, nêu tình trạng hiện tại và bước tiếp theo. Trả lời 3-5 câu.\nTicket: ${JSON.stringify(ticket)}\nTrao đổi: ${JSON.stringify(comments)}`;
  return generate(preferredModel, prompt, () => `Ticket “${ticket.title}”: ${ticket.description}. Trạng thái hiện tại: ${ticket.status || 'chưa rõ'}. Trao đổi: ${comments.length}. Cần đối chiếu triệu chứng với thông tin thiết bị và cập nhật bước xử lý tiếp theo.`, false)
    .then(result => result.result);
}

async function suggestResponses(ticket, comments = [], preferredModel = 'gpt-4o') {
  const prompt = `Viết đúng 3 gợi ý phản hồi khách hàng bằng tiếng Việt, phù hợp dữ kiện ticket và khác nhau về cách xử lý. Trả JSON thuần dạng {"suggestions":["...","...","..."]}. Persona của bạn phải tạo khác biệt rõ về cấu trúc và góc nhìn.\nTicket: ${JSON.stringify(ticket)}\nTrao đổi gần đây: ${JSON.stringify(comments.slice(-5))}`;
  const response = await generate(preferredModel, prompt, () => ({
    suggestions: [
      'Chào bạn, bên mình đã ghi nhận sự cố. Bạn vui lòng cho biết model thiết bị và các bước đã thử để hỗ trợ chính xác hơn.',
      `Với tình trạng “${ticket.title}”, bạn hãy thử kiểm tra lại kết nối/driver trước. Nếu lỗi vẫn còn, gửi mã lỗi và ảnh/video để kỹ thuật tiếp tục xử lý.`,
      'Cảm ơn bạn đã cung cấp thông tin. Chúng tôi sẽ đối chiếu thiết bị và lịch sử trao đổi rồi phản hồi phương án phù hợp; chưa thể xác nhận nguyên nhân khi chưa kiểm tra.',
    ],
  }), true);
  return Array.isArray(response.result.suggestions) ? response.result.suggestions.slice(0, 3) : [];
}

function getModels() {
  return getModelList();
}

function getModelStatuses() {
  return getModelList();
}

async function chatWithTicket(messages, preferredModel, context) {
  return chat(messages, preferredModel, context);
}

async function suggestReply(ticket, comments = [], preferredModel = 'gpt-4o') {
  return suggestResponses(ticket, comments, preferredModel);
}

module.exports = {
  getModelList,
  getModels,
  getModelStatuses,
  classifyTicket,
  diagnoseTicket,
  chat,
  chatWithTicket,
  summarizeTicket,
  suggestResponses,
  suggestReply,
  isRelevantToZillaGaming,
  OUT_OF_SCOPE_RESPONSE,
};
