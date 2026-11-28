import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import { authAPI } from '../api';

export default function LoginPage() {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({ full_name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const { login, loading } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      try {
        const res = await authAPI.register(form);
        const { token, user } = res.data.data;
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        useAuthStore.setState({ user, token, isAuthenticated: true, loading: false, error: null });
        navigate('/');
      } catch (err) {
        setError(err.response?.data?.message || 'Đăng ký thất bại');
      }
      return;
    }

    const result = await login({ email: form.email, password: form.password });
    if (result.success) {
      navigate('/');
    } else {
      setError(result.message);
    }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  return (
    <div className="login-page">
      <div className="login-bg-blur login-bg-blur-1" />
      <div className="login-bg-blur login-bg-blur-2" />

      <div className="login-card">
        <div className="login-logo">
          <div className="login-logo-icon">🤖</div>
          <h1>SupportAI</h1>
          <p>Hệ thống chăm sóc khách hàng tích hợp AI</p>
        </div>

        <div
          style={{
            display: 'flex',
            background: 'var(--bg-input)',
            borderRadius: 'var(--radius-sm)',
            padding: 4,
            marginBottom: 24,
          }}
        >
          {['login', 'register'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setError(''); }}
              style={{
                flex: 1,
                padding: '8px',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '0.875rem',
                fontWeight: 600,
                fontFamily: 'inherit',
                transition: 'all 0.2s',
                background: mode === m ? 'var(--bg-card)' : 'transparent',
                color: mode === m ? 'var(--text-primary)' : 'var(--text-muted)',
                boxShadow: mode === m ? 'var(--shadow-card)' : 'none',
              }}
            >
              {m === 'login' ? '🔑 Đăng nhập' : '📝 Đăng ký'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} id="auth-form">
          {mode === 'register' && (
            <div className="form-group">
              <label className="form-label required" htmlFor="input-name">Họ và tên</label>
              <input
                id="input-name"
                name="full_name"
                className="form-control"
                type="text"
                placeholder="Nguyễn Văn A"
                value={form.full_name}
                onChange={handleChange}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label required" htmlFor="input-email">Email</label>
            <input
              id="input-email"
              name="email"
              className="form-control"
              type="email"
              placeholder="email@example.com"
              value={form.email}
              onChange={handleChange}
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label required" htmlFor="input-password">Mật khẩu</label>
            <input
              id="input-password"
              name="password"
              className="form-control"
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={handleChange}
              required
              minLength={6}
            />
          </div>

          {error && (
            <div
              style={{
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: 'var(--radius-sm)',
                padding: '10px 14px',
                color: '#f87171',
                fontSize: '0.875rem',
                marginBottom: 16,
              }}
            >
              ❌ {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary w-full"
            disabled={loading}
            id="btn-submit-auth"
            style={{ justifyContent: 'center', padding: '12px' }}
          >
            {loading
              ? '⏳ Đang xử lý...'
              : mode === 'login' ? '🔑 Đăng nhập' : '🚀 Tạo tài khoản'
            }
          </button>
        </form>

        {mode === 'login' && (
          <div
            style={{
              marginTop: 24,
              padding: 16,
              background: 'var(--bg-input)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-primary)',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 10, fontWeight: 600 }}>
              🔑 Tài khoản demo:
            </div>
            {[
              { label: '👑 Admin', email: 'admin@support.vn', pwd: 'Admin123!' },
              { label: '🛠️ Agent', email: 'an.nguyen@support.vn', pwd: 'Agent123!' },
              { label: '👤 Khách hàng', email: 'chau.le@gmail.com', pwd: 'Customer123!' },
            ].map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => setForm({ ...form, email: acc.email, password: acc.pwd })}
                style={{
                  display: 'block',
                  width: '100%',
                  textAlign: 'left',
                  background: 'none',
                  border: '1px solid var(--border-primary)',
                  borderRadius: 6,
                  padding: '6px 10px',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                  marginBottom: 6,
                  fontFamily: 'inherit',
                  transition: 'all 0.15s',
                }}
                onMouseEnter={e => e.target.style.background = 'var(--bg-card)'}
                onMouseLeave={e => e.target.style.background = 'none'}
              >
                {acc.label}: <span style={{ color: 'var(--brand-primary-light)' }}>{acc.email}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
