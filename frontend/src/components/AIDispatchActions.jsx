import { useEffect, useState } from 'react';

const INITIAL_DETAILS = {
  branch: 'Showroom Quận 1',
  time: '',
  phone: '',
  address: '',
  note: '',
};

export default function AIDispatchActions({ onConfirm, requestedType, requestId, submitting = false }) {
  const [type, setType] = useState('');
  const [details, setDetails] = useState(INITIAL_DETAILS);

  useEffect(() => {
    if (requestedType && requestId) setType(requestedType);
  }, [requestedType, requestId]);

  function updateField(event) {
    setDetails(current => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    const confirmed = await onConfirm(type, details);
    if (confirmed) {
      setType('');
      setDetails(INITIAL_DETAILS);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-col gap-2">
        <button type="button" onClick={() => setType(current => current === 'onsite' ? '' : 'onsite')}
          aria-expanded={type === 'onsite'}
          className="rounded-lg border border-violet-300/30 bg-violet-400/10 px-3 py-2 text-left text-xs font-semibold text-violet-100 hover:bg-violet-400/20">
          🤖🛠️ Nhờ AI Điều phối Kỹ thuật viên đến tận nơi
        </button>
        <button type="button" onClick={() => setType(current => current === 'shop' ? '' : 'shop')}
          aria-expanded={type === 'shop'}
          className="rounded-lg border border-cyan-300/30 bg-cyan-400/10 px-3 py-2 text-left text-xs font-semibold text-cyan-100 hover:bg-cyan-400/20">
          🤖🏪 Nhờ AI Đặt lịch mang sản phẩm qua Shop
        </button>
      </div>
      {type && (
        <form onSubmit={submit} className="grid gap-3 rounded-xl border border-white/10 bg-black/20 p-3 sm:grid-cols-2">
          {type === 'shop' ? (
            <label className="text-xs text-gray-300">
              Chi nhánh Shop
              <select name="branch" value={details.branch} onChange={updateField} required className="form-control mt-1">
                <option>Showroom Quận 1</option>
                <option>Showroom Quận 10</option>
                <option>Showroom Bình Thạnh</option>
              </select>
            </label>
          ) : (
            <label className="text-xs text-gray-300">
              Địa chỉ nhà
              <input name="address" value={details.address} onChange={updateField} required maxLength={300}
                placeholder="Số nhà, đường, phường/xã, quận/huyện" className="form-control mt-1" />
            </label>
          )}
          <label className="text-xs text-gray-300">
            Khung giờ hẹn
            <input name="time" type="datetime-local" value={details.time} onChange={updateField} required className="form-control mt-1" />
          </label>
          <label className="text-xs text-gray-300 sm:col-span-2">
            Số điện thoại
            <input name="phone" type="tel" value={details.phone} onChange={updateField} required maxLength={30}
              autoComplete="tel" className="form-control mt-1" />
          </label>
          <label className="text-xs text-gray-300 sm:col-span-2">
            Ghi chú thiết bị
            <textarea name="note" value={details.note} onChange={updateField} maxLength={1000} rows={2}
              placeholder="Tên/model thiết bị và tình trạng hiện tại" className="form-control mt-1" />
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={submitting} className="rounded-lg bg-cyan-400/15 px-3 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-400/25 disabled:opacity-50">
              {submitting ? '⏳ Đang điều phối...' : '✅ Xác nhận để AI Điều phối'}
            </button>
            <button type="button" onClick={() => setType('')} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-300">
              Hủy
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
