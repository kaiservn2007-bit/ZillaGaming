import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { authAPI } from '../api';
import { AvatarImage } from '../components/MediaComponents';
import useAuthStore from '../store/authStore';
import useUIStore from '../store/uiStore';
import { clearAuthStorage, DEFAULT_ACCOUNTS } from '../store/accountSessions';
import zillaLogo from '../assets/zillaGaming-fotor-bg-remover.png';

const ROLE_LABELS = { admin: 'Admin', agent: 'Agent', customer: 'Khách hàng' };

function getDestination(role) {
  if (role === 'customer') return '/';
  if (role === 'agent') return '/agent-dashboard';
  return '/dashboard';
}

function AccountCard({ account, saved, onSelect, onRemove }) {
  return (
    <div className="relative">
      <button type="button" onClick={onSelect}
        className="flex w-full flex-col items-center rounded-xl border border-white/[0.08] bg-[#0b0f17] px-3 pb-3 pt-4 text-center transition hover:border-[#00ff88]/50 hover:bg-[#00ff88]/[0.04]">
        <span className="mb-2 h-14 w-14 overflow-hidden rounded-full border border-[#00ff88]/25">
          <AvatarImage avatar={account.avatar_url} name={account.full_name} />
        </span>
        <span className="max-w-full truncate text-xs font-semibold text-white">{account.full_name}</span>
        <span className="mt-1 rounded-full border border-[#00d4ff]/20 bg-[#00d4ff]/[0.06] px-2 py-0.5 text-[10px] text-[#00d4ff]">
          {ROLE_LABELS[account.role] || account.role}
        </span>
        <span className="mt-2 text-[10px] text-gray-600">{saved ? 'Đăng nhập 1 chạm' : 'Đăng nhập lần đầu'}</span>
      </button>
      {saved && (
        <button type="button" onClick={onRemove} aria-label={`Xóa ${account.full_name} khỏi đăng nhập nhanh`}
          className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-xs text-gray-400 hover:bg-rose-500 hover:text-white">×</button>
      )}
    </div>
  );
}

function ResetAccountsDialog({ onClose, onReset }) {
  const [email, setEmail] = useState('admin@zillagaming.vn');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (!window.confirm('Xóa các tài khoản Customer đã đăng ký? Ticket và bình luận sẽ được giữ lại, chuyển sang Gamer Demo.')) return;
    setBusy(true);
    setError('');
    try {
      await onReset(email, password);
      onClose();
    } catch (requestError) {
      setError(requestError.message || 'Không thể làm mới tài khoản.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Làm mới tài khoản">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-rose-400/25 bg-[#141b26] p-6 shadow-[0_0_35px_#fb718515]">
        <h2 className="text-lg font-bold text-white">🔄 Làm mới tài khoản</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-400">Chỉ Admin được phép xóa. Các tài khoản Customer đăng ký sẽ bị xóa; ticket và bình luận được bảo toàn, chuyển sang Gamer Demo.</p>
        <label className="mt-4 block text-xs uppercase tracking-wide text-gray-500">Email Admin</label>
        <input type="email" value={email} onChange={event => setEmail(event.target.value)} required
          className="mt-1 w-full rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-2.5 text-sm text-white outline-none focus:border-[#00ff88]/50" />
        <label className="mt-3 block text-xs uppercase tracking-wide text-gray-500">Mật khẩu Admin</label>
        <input type="password" value={password} onChange={event => setPassword(event.target.value)} required
          className="mt-1 w-full rounded-lg border border-white/10 bg-[#0b0f17] px-3 py-2.5 text-sm text-white outline-none focus:border-[#00ff88]/50" />
        {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300">Hủy</button>
          <button type="submit" disabled={busy} className="rounded-lg bg-rose-500/90 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? 'Đang làm mới...' : 'Xác nhận reset'}</button>
        </div>
      </form>
    </div>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [switchingEmail, setSwitchingEmail] = useState('');
  const [showAccountManager, setShowAccountManager] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const formRef = useRef(null);
  const { login, loading, savedAccounts, removeSavedAccount, switchAccount, clearSavedAccounts, logout } = useAuthStore();
  const toast = useUIStore();

  useEffect(() => {
    clearAuthStorage();
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false, savedAccounts: [], loading: false, error: null });
  }, []);

  const accountCards = useMemo(() => {
    const savedByEmail = new Map(savedAccounts.map(account => [account.email.toLowerCase(), account]));
    const cards = DEFAULT_ACCOUNTS.map(account => ({
      ...account,
      ...(savedByEmail.get(account.email.toLowerCase()) || {}),
      isSaved: savedByEmail.has(account.email.toLowerCase()),
    }));
    savedAccounts.forEach(account => {
      if (!cards.some(card => card.email.toLowerCase() === account.email.toLowerCase())) {
        cards.push({ ...account, isSaved: true });
      }
    });
    return cards;
  }, [savedAccounts]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const result = await login({ email, password });
    if (result.success) navigate(getDestination(useAuthStore.getState().user?.role));
    else setError(result.message);
  }

  async function selectAccount(account) {
    setError('');
    if (!account.isSaved || !account.token) {
      setEmail(account.email);
      setPassword('');
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => formRef.current?.querySelector('input[type="password"]')?.focus(), 250);
      return;
    }
    setSwitchingEmail(account.email);
    const result = await switchAccount(account);
    setSwitchingEmail('');
    if (result.success) navigate(getDestination(result.user.role));
    else setError(result.message);
  }

  async function resetAccounts(adminEmail, adminPassword) {
    const loginResponse = await authAPI.login({ email: adminEmail, password: adminPassword });
    const adminSession = loginResponse.data.data;
    if (adminSession.user.role !== 'admin') throw new Error('Tài khoản này không có quyền Admin.');
    const response = await authAPI.resetAccounts(adminSession.token);
    clearSavedAccounts();
    logout();
    setEmail('');
    setPassword('');
    setShowAccountManager(false);
    toast.success('Đã làm mới tài khoản', response.data.message);
  }

  return (
    <div className="zilla-auth-page min-h-screen bg-[#0a0a0f] flex items-center justify-center px-4 py-10 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-[#00ff88]/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-[#00cfff]/10 rounded-full blur-[120px]" />
      </div>
      <div className="absolute inset-0 pointer-events-none opacity-[0.03]" style={{ backgroundImage: 'linear-gradient(#00ff88 1px, transparent 1px), linear-gradient(90deg, #00ff88 1px, transparent 1px)', backgroundSize: '48px 48px' }} />

      <div className="relative w-full max-w-xl">
        <div className="absolute -inset-[1px] rounded-2xl bg-gradient-to-br from-[#00ff88]/40 via-[#00cfff]/20 to-[#00ff88]/30 blur-sm" />
        <div className="relative rounded-2xl border border-white/5 bg-[#111118] px-6 py-8 shadow-2xl sm:px-8">
          <div className="mb-6 flex flex-col items-center">
            <div className="mb-2 flex h-20 w-20 items-center justify-center overflow-hidden">
              <img src={zillaLogo} alt="Zilla Gaming" className="h-full w-full scale-[1.85] object-contain" />
            </div>
            <h1 className="text-2xl font-bold uppercase" style={{ fontFamily: 'Orbitron, sans-serif' }}>
              <span className="text-white">Zilla </span><span className="text-[#00ff88]">Gaming</span>
            </h1>
            <p className="mt-1 text-sm text-gray-500">Đăng nhập tài khoản của bạn</p>
          </div>

          <section className="mb-6 rounded-xl border border-[#00d4ff]/15 bg-[#0b0f17] p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-white">Đăng nhập nhanh</h2>
                <p className="mt-0.5 text-xs text-gray-500">Tài khoản đã xác thực trên thiết bị có thể đăng nhập 1 chạm.</p>
              </div>
              <button type="button" onClick={() => setShowAccountManager(true)} className="shrink-0 text-xs text-[#00d4ff] hover:text-[#00ff88]">Quản lý</button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {accountCards.map(account => (
                <AccountCard
                  key={account.email}
                  account={account}
                  saved={account.isSaved}
                  onSelect={() => selectAccount(account)}
                  onRemove={account.isSaved ? () => removeSavedAccount(account.email) : undefined}
                />
              ))}
              <button type="button" onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className="flex min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.02] text-sm text-gray-400 transition hover:border-[#00ff88]/50 hover:text-[#00ff88]">
                <span className="mb-2 text-2xl">➕</span>Dùng tài khoản khác
              </button>
            </div>
            {switchingEmail && <p className="mt-3 text-center text-xs text-[#00d4ff]">Đang chuyển sang {switchingEmail}...</p>}
          </section>

          <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs uppercase tracking-widest text-gray-500">Email</label>
              <input id="login-email" type="email" required autoComplete="username" placeholder="gamer@example.com" value={email} onChange={event => setEmail(event.target.value)}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-[#00ff88]/60" />
            </div>
            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs uppercase tracking-widest text-gray-500">Mật khẩu</label>
              <div className="relative">
                <input id="login-password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" placeholder="••••••••" value={password} onChange={event => setPassword(event.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 pr-12 text-sm text-white outline-none placeholder:text-gray-600 focus:border-[#00ff88]/60" />
                <button type="button" onClick={() => setShowPassword(value => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500 hover:text-white">{showPassword ? 'Ẩn' : 'Hiện'}</button>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
            <button type="submit" disabled={loading || !!switchingEmail}
              className="w-full rounded-lg bg-gradient-to-r from-[#00ff88] to-[#00cfff] py-3 text-sm font-bold uppercase tracking-widest text-[#0a0a0f] shadow-[0_0_20px_#00ff8840] transition hover:brightness-110 disabled:opacity-50">
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>

          <button type="button" onClick={() => setShowReset(true)} className="mt-5 w-full rounded-lg border border-rose-400/15 bg-rose-400/[0.03] px-3 py-2.5 text-xs text-rose-300 hover:border-rose-400/40 hover:bg-rose-400/[0.07]">
            🔄 Làm mới / Xóa các tài khoản đã đăng ký
          </button>
          <p className="mt-5 text-center text-xs text-gray-500">
            Chưa có tài khoản? <a href="/register" className="font-medium text-[#00ff88] hover:text-[#00d4ff]">Đăng ký ngay</a>
          </p>
        </div>
      </div>

      {showAccountManager && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Quản lý tài khoản">
          <div className="w-full max-w-2xl rounded-2xl border border-[#00d4ff]/20 bg-[#141b26] p-5">
            <div className="mb-4 flex items-center justify-between">
              <div><h2 className="text-lg font-bold text-white">Quản lý tài khoản</h2><p className="text-xs text-gray-500">Xóa khỏi danh sách nhanh sẽ không xóa tài khoản trên máy chủ.</p></div>
              <button type="button" onClick={() => setShowAccountManager(false)} className="rounded-lg px-3 py-1 text-gray-400 hover:bg-white/10" aria-label="Đóng">✕</button>
            </div>
            <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4">
              {accountCards.map(account => (
                <AccountCard key={account.email} account={account} saved={account.isSaved}
                  onSelect={() => { setShowAccountManager(false); selectAccount(account); }}
                  onRemove={account.isSaved ? () => removeSavedAccount(account.email) : undefined} />
              ))}
            </div>
            <div className="mt-5 flex flex-wrap justify-between gap-2">
              <button type="button" onClick={() => { setShowAccountManager(false); setShowReset(true); }} className="rounded-lg border border-rose-400/25 px-4 py-2 text-sm text-rose-300 hover:bg-rose-400/10">🔄 Làm mới tài khoản (Admin)</button>
              <button type="button" onClick={() => setShowAccountManager(false)} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-gray-300">Đóng</button>
            </div>
          </div>
        </div>
      )}
      {showReset && <ResetAccountsDialog onClose={() => setShowReset(false)} onReset={resetAccounts} />}
    </div>
  );
}
