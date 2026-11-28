import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { userAPI } from '../api';
import useAuthStore from '../store/authStore';
import useUIStore from '../store/uiStore';
import { getInitials } from '../utils';
import { DEFAULT_ACCOUNTS, saveAccountSession } from '../store/accountSessions';

export const GAMER_AVATARS = ['🎮', '🎧', '⌨️', '🖱️', '🕹️', '👾'];

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

async function compressImage(file) {
  const source = await fileToDataUrl(file);
  const image = new Image();
  image.src = source;
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
  });
  const scale = Math.min(1, 512 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export function AvatarImage({ avatar, name, className = '' }) {
  if (avatar?.startsWith('data:image/') || avatar?.startsWith('https://')) {
    return <img src={avatar} alt={`${name || 'Người dùng'} avatar`} className={`h-full w-full object-cover ${className}`} />;
  }
  if (GAMER_AVATARS.includes(avatar)) {
    return <span className={`flex h-full w-full items-center justify-center bg-[#12251f] text-xl ${className}`}>{avatar}</span>;
  }
  return (
    <span className={`flex h-full w-full items-center justify-center bg-gradient-to-br from-[#00ff88] to-[#00d4ff] font-bold text-[#0b0f17] ${className}`}>
      {getInitials(name)}
    </span>
  );
}

export function CameraCaptureModal({ onCapture, onClose, onFallback, maxDimension = 1280, quality = 0.88 }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [image, setImage] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);

  useEffect(() => {
    let active = true;
    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Thiết bị không hỗ trợ webcam.');
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (!active) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      } catch (error) {
        if (active) {
          setCameraError(error.message || 'Không thể mở webcam.');
          onFallback?.();
          onClose();
        }
      }
    }
    startCamera();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, [onClose, onFallback]);

  function capture() {
    if (!videoRef.current) return;
    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight) return;
    const scale = Math.min(1, maxDimension / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    setImage(canvas.toDataURL('image/jpeg', quality));
  }

  function useImage() {
    if (!image) return;
    onCapture(image);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Chụp ảnh bằng camera">
      <div className="w-full max-w-2xl rounded-2xl border border-[#00d4ff]/30 bg-[#141b26] p-5 shadow-[0_0_35px_#00d4ff20]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">📸 Chụp ảnh trực tiếp</h2>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1 text-gray-400 hover:bg-white/10" aria-label="Đóng">✕</button>
        </div>
        {cameraError ? (
          <p role="alert" className="text-sm text-rose-300">{cameraError} Đang mở lựa chọn tệp thay thế...</p>
        ) : image ? (
          <img src={image} alt="Ảnh vừa chụp" className="max-h-[60vh] w-full rounded-xl bg-black object-contain" />
        ) : (
          <video ref={videoRef} autoPlay playsInline onLoadedMetadata={() => setCameraReady(true)} className="max-h-[60vh] w-full rounded-xl bg-black object-contain" />
        )}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {image && <button type="button" onClick={() => setImage('')} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300">Chụp lại</button>}
          {!image && <button type="button" onClick={capture} disabled={!cameraReady} className="rounded-lg bg-[#00d4ff]/15 px-4 py-2 text-sm font-semibold text-[#00d4ff] disabled:opacity-50">Chụp ngay</button>}
          {image && <button type="button" onClick={useImage} className="rounded-lg bg-[#00ff88] px-4 py-2 text-sm font-bold text-[#0b0f17]">Sử dụng ảnh này</button>}
        </div>
      </div>
    </div>
  );
}

export function AvatarPicker({ value, onChange }) {
  const fileInputRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const showError = useUIStore(state => state.error);

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showError('Tệp không hợp lệ', 'Ảnh đại diện chỉ hỗ trợ định dạng ảnh.');
      return;
    }
    try {
      onChange(await compressImage(file));
    } catch (error) {
      showError('Không thể tải ảnh', error.message);
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center gap-4">
        <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-[#00ff88]/50">
          <AvatarImage avatar={value} name="Ảnh đại diện" />
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
          <button type="button" onClick={() => fileInputRef.current?.click()} className="rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-200 hover:border-[#00ff88]/50">📁 Tải ảnh lên</button>
          <button type="button" onClick={() => setCameraOpen(true)} className="rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-200 hover:border-[#00d4ff]/50">📸 Chụp bằng camera</button>
        </div>
      </div>
      <p className="mb-2 text-xs uppercase tracking-wider text-gray-500">Avatar Gamer có sẵn</p>
      <div className="grid grid-cols-6 gap-2">
        {GAMER_AVATARS.map(avatar => (
          <button key={avatar} type="button" onClick={() => onChange(avatar)} aria-label={`Chọn avatar ${avatar}`}
            className={`rounded-xl border p-2 text-2xl ${value === avatar ? 'border-[#00ff88] bg-[#00ff88]/10 shadow-[0_0_14px_#00ff8830]' : 'border-white/10 bg-white/[0.03]'}`}>
            {avatar}
          </button>
        ))}
      </div>
      {cameraOpen && (
        <CameraCaptureModal
          onCapture={onChange}
          maxDimension={512}
          quality={0.82}
          onClose={() => setCameraOpen(false)}
          onFallback={() => {
            if (fileInputRef.current) {
              fileInputRef.current.setAttribute('capture', 'user');
              fileInputRef.current.click();
              fileInputRef.current.removeAttribute('capture');
            }
          }}
        />
      )}
    </div>
  );
}

export function ProfileModal() {
  const isOpen = useUIStore(state => state.profileModalOpen);
  const close = useUIStore(state => state.closeProfileModal);
  const showSuccess = useUIStore(state => state.success);
  const showError = useUIStore(state => state.error);
  const { user, savedAccounts, switchAccount, removeSavedAccount } = useAuthStore();
  const navigate = useNavigate();
  const [avatar, setAvatar] = useState(user?.avatar_url || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => setAvatar(user?.avatar_url || ''), [user?.avatar_url, isOpen]);

  if (!isOpen) return null;

  async function saveAvatar() {
    setSaving(true);
    try {
      const response = await userAPI.updateAvatar(avatar);
      const updatedUser = { ...user, ...response.data.data };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      const token = useAuthStore.getState().token;
      const updatedAccounts = token ? saveAccountSession(updatedUser, token) : savedAccounts;
      useAuthStore.setState({ user: updatedUser, savedAccounts: updatedAccounts });
      showSuccess('Đã lưu hồ sơ', 'Ảnh đại diện đã được cập nhật.');
      close();
    } catch (error) {
      showError('Không thể lưu ảnh đại diện', error.response?.data?.message || 'Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  }

  async function selectSavedAccount(account) {
    if (!account.token) {
      close();
      navigate('/login', { state: { email: account.email } });
      return;
    }
    const result = await switchAccount(account);
    if (!result.success) {
      showError('Không thể chuyển tài khoản', result.message);
      return;
    }
    close();
    navigate(result.user.role === 'customer' ? '/' : result.user.role === 'agent' ? '/agent-dashboard' : '/dashboard');
  }

  const quickAccounts = DEFAULT_ACCOUNTS.map(account => ({
    ...account,
    ...(savedAccounts.find(saved => saved.email.toLowerCase() === account.email.toLowerCase()) || {}),
  }));
  savedAccounts.forEach(account => {
    if (!quickAccounts.some(saved => saved.email.toLowerCase() === account.email.toLowerCase())) {
      quickAccounts.push(account);
    }
  });

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Hồ sơ và ảnh đại diện">
      <div className="w-full max-w-lg rounded-2xl border border-[#00ff88]/25 bg-[#141b26] p-6 shadow-[0_0_35px_#00ff8815]">
        <div className="mb-5 flex items-center justify-between">
          <div><h2 className="text-xl font-bold text-white">Hồ sơ &amp; Ảnh đại diện</h2><p className="text-sm text-gray-500">{user?.full_name}</p></div>
          <button type="button" onClick={close} className="rounded-lg px-3 py-1 text-gray-400 hover:bg-white/10" aria-label="Đóng">✕</button>
        </div>
        <AvatarPicker value={avatar} onChange={setAvatar} />
        <div className="mt-6 border-t border-white/[0.07] pt-5">
          <h3 className="mb-3 text-sm font-semibold text-white">Chuyển đổi tài khoản nhanh</h3>
          <div className="max-h-52 space-y-2 overflow-y-auto">
            {quickAccounts.map(account => {
              const isCurrent = account.email === user?.email;
              return (
                <div key={account.email} className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${isCurrent ? 'border-[#00ff88]/35 bg-[#00ff88]/[0.05]' : 'border-white/[0.07] bg-[#0b0f17]'}`}>
                  <button type="button" onClick={() => selectSavedAccount(account)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <span className="h-9 w-9 shrink-0 overflow-hidden rounded-full"><AvatarImage avatar={account.avatar_url} name={account.full_name} /></span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-white">{account.full_name}</span>
                      <span className="block truncate text-xs text-gray-500">{isCurrent ? 'Tài khoản hiện tại' : account.token ? 'Chuyển đổi 1 chạm' : 'Đăng nhập lần đầu'} · {account.role}</span>
                    </span>
                  </button>
                  {!isCurrent && savedAccounts.some(saved => saved.email === account.email) && (
                    <button type="button" onClick={() => removeSavedAccount(account.email)} aria-label={`Xóa phiên ${account.email}`} className="px-2 text-gray-500 hover:text-rose-300">×</button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={close} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300">Hủy</button>
          <button type="button" disabled={saving} onClick={saveAvatar} className="rounded-lg bg-gradient-to-r from-[#00ff88] to-[#00d4ff] px-5 py-2 text-sm font-bold text-[#0b0f17] disabled:opacity-50">{saving ? 'Đang lưu...' : 'Lưu ảnh đại diện'}</button>
        </div>
      </div>
    </div>
  );
}

async function fileToAttachment(file) {
  const dataUrl = await fileToDataUrl(file);
  return { name: file.name, type: file.type, size: file.size, dataUrl };
}

export function MediaGallery({ attachments = [] }) {
  const [selected, setSelected] = useState(null);
  if (!attachments.length) return null;
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {attachments.map((file, index) => (
          <button key={`${file.name}-${index}`} type="button" onClick={() => setSelected(file)}
            className="overflow-hidden rounded-xl border border-white/10 bg-[#0b0f17] text-left hover:border-[#00d4ff]/50">
            {file.type?.startsWith('video/') ? <video src={file.dataUrl} className="h-32 w-full object-cover" /> : <img src={file.dataUrl} alt={file.name} className="h-32 w-full object-cover" />}
            <span className="block truncate px-2 py-1.5 text-xs text-gray-400">{file.name}</span>
          </button>
        ))}
      </div>
      {selected && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" onClick={() => setSelected(null)}>
          <button type="button" className="absolute right-5 top-4 text-3xl text-white" aria-label="Đóng xem minh chứng">×</button>
          {selected.type?.startsWith('video/')
            ? <video src={selected.dataUrl} controls autoPlay className="max-h-[88vh] max-w-full" onClick={event => event.stopPropagation()} />
            : <img src={selected.dataUrl} alt={selected.name} className="max-h-[88vh] max-w-full object-contain" onClick={event => event.stopPropagation()} />}
        </div>
      )}
    </>
  );
}

export function ImageVideoAttachments({ attachments, setAttachments, label = 'Minh chứng sản phẩm (Ảnh / Video)' }) {
  const inputRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const showError = useUIStore(state => state.error);

  async function addFiles(files) {
    const selectedFiles = Array.from(files || []);
    if (selectedFiles.some(file => !/^(image|video)\//.test(file.type))) {
      showError('Tệp không hợp lệ', 'Chỉ chấp nhận tệp ảnh hoặc video.');
      return;
    }
    if (selectedFiles.some(file => file.size > (file.type.startsWith('video/') ? 20 : 8) * 1024 * 1024)) {
      showError('Tệp quá lớn', 'Dung lượng tối đa là 8 MB mỗi ảnh và 20 MB mỗi video.');
      return;
    }
    if (attachments.length + selectedFiles.length > 5) {
      showError('Quá nhiều tệp', 'Mỗi lần gửi được đính kèm tối đa 5 tệp.');
      return;
    }
    const currentSize = attachments.reduce((sum, file) => sum + (file.size || 0), 0);
    if (currentSize + selectedFiles.reduce((sum, file) => sum + file.size, 0) > 30 * 1024 * 1024) {
      showError('Tổng dung lượng quá lớn', 'Tổng dung lượng minh chứng không vượt quá 30 MB.');
      return;
    }
    try {
      const loaded = await Promise.all(selectedFiles.map(fileToAttachment));
      setAttachments(current => [...current, ...loaded]);
    } catch (error) {
      showError('Không thể tải minh chứng', error.message);
    }
  }

  async function addCameraImage(dataUrl) {
    const size = Math.ceil((dataUrl.length * 3) / 4);
    if (attachments.length >= 5 || attachments.reduce((sum, file) => sum + (file.size || 0), size) > 30 * 1024 * 1024) {
      showError('Không thể thêm ảnh', 'Đã đạt giới hạn số lượng hoặc dung lượng minh chứng.');
      return;
    }
    setAttachments(current => [...current, { name: `anh-camera-${Date.now()}.jpg`, type: 'image/jpeg', size, dataUrl }]);
  }

  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold text-white">{label}</h3>
      <p className="mb-3 text-xs text-gray-500">Tối đa 5 tệp; ảnh 8 MB/tệp, video 20 MB/tệp, tổng 30 MB.</p>
      <input ref={inputRef} type="file" accept="image/*,video/*" multiple onChange={event => { addFiles(event.target.files); event.target.value = ''; }} className="hidden" />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => inputRef.current?.click()} className="rounded-xl border border-[#00d4ff]/30 bg-[#00d4ff]/[0.06] px-4 py-2.5 text-sm font-semibold text-[#00d4ff] hover:bg-[#00d4ff]/10">📁 Tải Ảnh / Video lên</button>
        <button type="button" onClick={() => setCameraOpen(true)} className="rounded-xl border border-[#00ff88]/30 bg-[#00ff88]/[0.06] px-4 py-2.5 text-sm font-semibold text-[#00ff88] hover:bg-[#00ff88]/10">📸 Chụp ảnh trực tiếp</button>
      </div>
      {attachments.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {attachments.map((file, index) => (
            <div key={`${file.name}-${index}`} className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0b0f17]">
              {file.type.startsWith('video/') ? <video src={file.dataUrl} controls className="h-32 w-full object-cover" /> : <img src={file.dataUrl} alt={file.name} className="h-32 w-full object-cover" />}
              <button type="button" onClick={() => setAttachments(current => current.filter((_, fileIndex) => fileIndex !== index))}
                className="absolute right-2 top-2 rounded-full bg-black/75 px-2 py-1 text-xs text-white" aria-label={`Xóa ${file.name}`}>✕</button>
              <p className="truncate px-2 py-1.5 text-xs text-gray-400">{file.name}</p>
            </div>
          ))}
        </div>
      )}
      {cameraOpen && (
        <CameraCaptureModal
          onCapture={addCameraImage}
          onClose={() => setCameraOpen(false)}
          onFallback={() => {
            if (inputRef.current) {
              inputRef.current.setAttribute('capture', 'environment');
              inputRef.current.click();
              inputRef.current.removeAttribute('capture');
            }
          }}
        />
      )}
    </section>
  );
}
