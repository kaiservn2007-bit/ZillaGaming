import { useEffect, useState } from 'react';
import { aiAPI } from '../api';

const MODEL_OPTIONS = [
  { value: 'auto', label: '🔄 Tự động chọn model' },
  { value: 'gpt-4o', label: '🤖 GPT-4o • Kỹ sư Phần cứng Zilla' },
  { value: 'claude-3-5-sonnet', label: '💬 Claude 3.5 • Chuyên viên Bảo hành & CSKH' },
  { value: 'gemini-1.5-pro', label: '✨ Gemini 1.5 Pro • Giải pháp & Tương thích' },
  { value: 'deepseek-r1', label: '⚡ DeepSeek R1 • Chẩn đoán Nhanh' },
];

export default function AIModelSelector({ value, onChange }) {
  const [models, setModels] = useState([]);
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    let active = true;
    aiAPI.models()
      .then(response => {
        if (active) setModels(response.data.data || []);
      })
      .catch(() => {
        if (active) setStatusError('Không tải được trạng thái cấu hình model.');
      });
    return () => { active = false; };
  }, []);

  const statusById = new Map(models.map(model => [model.id, model.ready]));

  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs text-gray-400">
      <span>Model AI</span>
      <select
        value={value}
        onChange={event => onChange(event.target.value)}
        className="min-w-0 rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-2 text-sm text-gray-200 outline-none focus:border-[#00d4ff]/60"
        aria-label="Chọn model AI"
      >
        {MODEL_OPTIONS.map(option => {
          const ready = statusById.get(option.value);
          const status = ready === undefined ? '' : ready ? ' · sẵn sàng' : ' · chưa cấu hình key';
          return <option key={option.value} value={option.value}>{option.label}{status}</option>;
        })}
      </select>
      {statusError && <span className="text-amber-300">{statusError}</span>}
    </label>
  );
}
