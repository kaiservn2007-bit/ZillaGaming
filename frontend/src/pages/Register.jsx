import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authAPI } from '../api'
import useAuthStore from '../store/authStore'
import zillaLogo from '../assets/zillaGaming-fotor-bg-remover.png'
import { AvatarPicker } from '../components/MediaComponents'
import { clearAuthStorage, saveAccountSession } from '../store/accountSessions'

export default function Register() {
  const [showPassword, setShowPassword] = useState(false)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [avatar, setAvatar] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    clearAuthStorage()
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false, savedAccounts: [], loading: false, error: null })
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const response = await authAPI.register({
        full_name: username.trim(),
        email: email.trim(),
        password,
        avatar_url: avatar || null,
      })
      const { token, user } = response.data.data
      localStorage.setItem('token', token)
      localStorage.setItem('user', JSON.stringify(user))
      const savedAccounts = saveAccountSession(user, token)
      useAuthStore.setState({ user, token, savedAccounts, isAuthenticated: true, loading: false, error: null })
      navigate('/dashboard')
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Đăng ký thất bại')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="zilla-auth-page min-h-screen bg-[#0a0a0f] flex items-center justify-center px-4 relative overflow-hidden">

      {/* Ambient glow — tông xanh đồng bộ */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-[#00ff88]/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-[#00cfff]/10 rounded-full blur-[120px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#00ff88]/5 rounded-full blur-[140px]" />
      </div>

      {/* Grid overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(#00ff88 1px, transparent 1px), linear-gradient(90deg, #00ff88 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Card */}
      <div className="relative w-full max-w-md">
        {/* Neon border glow — xanh */}
        <div className="absolute -inset-[1px] rounded-2xl bg-gradient-to-br from-[#00ff88]/40 via-[#00cfff]/20 to-[#00ff88]/30 blur-sm" />

        <div className="relative bg-[#111118] rounded-2xl px-8 py-10 shadow-2xl border border-white/5">

          {/* Logo / Brand */}
          <div className="flex flex-col items-center mb-8">
            <div className="w-32 h-32 mb-2 flex items-center justify-center overflow-hidden drop-shadow-[0_0_16px_#00cfff60]">
              <img src={zillaLogo} alt="Zilla Gaming" className="w-full h-full object-contain scale-[1.85]" />
            </div>
            <h1 className="text-2xl font-bold uppercase" style={{fontFamily:'Orbitron, sans-serif'}}>
              <span className="text-white">Zilla </span>
              <span className="text-[#00ff88]">Gaming</span>
            </h1>
            <p className="text-sm text-gray-500 mt-1 tracking-wide">Tạo tài khoản mới</p>
          </div>

          {/* Social signup */}
          <div className="flex gap-3 mb-6">
            <button type="button"
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg
                         bg-white/5 border border-white/10 text-gray-300 text-sm font-medium
                         hover:bg-white/10 hover:border-white/20 hover:text-white
                         transition-all duration-200 cursor-pointer">
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M5.266 9.765A7.077 7.077 0 0 1 12 4.909c1.69 0 3.218.6 4.418 1.582L19.91 3C17.782 1.145 15.055 0 12 0 7.27 0 3.198 2.698 1.24 6.65l4.026 3.115Z" />
                <path fill="#34A853" d="M16.04 18.013c-1.09.703-2.474 1.078-4.04 1.078a7.077 7.077 0 0 1-6.723-4.823l-4.04 3.067A11.965 11.965 0 0 0 12 24c2.933 0 5.735-1.043 7.834-3l-3.793-2.987Z" />
                <path fill="#4A90D9" d="M19.834 21c2.195-2.048 3.62-5.096 3.62-9 0-.71-.109-1.473-.272-2.182H12v4.637h6.436c-.317 1.559-1.17 2.766-2.395 3.558L19.834 21Z" />
                <path fill="#FBBC05" d="M5.277 14.268A7.12 7.12 0 0 1 4.909 12c0-.782.125-1.533.357-2.235L1.24 6.65A11.934 11.934 0 0 0 0 12c0 1.92.445 3.73 1.237 5.335l4.04-3.067Z" />
              </svg>
              Google
            </button>
            <button type="button"
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg
                         bg-white/5 border border-white/10 text-gray-300 text-sm font-medium
                         hover:bg-[#1877f2]/20 hover:border-[#1877f2]/50 hover:text-white
                         transition-all duration-200 cursor-pointer">
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="#1877F2">
                <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z" />
              </svg>
              Facebook
            </button>
          </div>

          {/* Divider */}
          <div className="flex items-center gap-3 mb-6">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-xs text-gray-600 uppercase tracking-widest">hoặc</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="zilla-auth-form space-y-4">

            {/* Username */}
            <div className="group">
              <label className="block text-xs text-gray-500 uppercase tracking-widest mb-1.5
                               group-focus-within:text-[#00ff88] transition-colors">
                Họ tên
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600
                                 group-focus-within:text-[#00ff88] transition-colors pointer-events-none">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                  </svg>
                </span>
                <input type="text" placeholder="Nguyễn Văn A" value={username} onChange={e => setUsername(e.target.value)} required
                  className="zilla-icon-input w-full bg-white/5 border border-white/10 rounded-lg pl-10 pr-4 py-3
                             text-sm text-white placeholder-gray-600
                             focus:outline-none focus:border-[#00ff88]/60 focus:shadow-[0_0_0_3px_#00ff8818]
                             hover:border-white/20 transition-all duration-200" />
              </div>
            </div>

            {/* Email */}
            <div className="group">
              <label className="block text-xs text-gray-500 uppercase tracking-widest mb-1.5
                               group-focus-within:text-[#00ff88] transition-colors">
                Email
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600
                                 group-focus-within:text-[#00ff88] transition-colors pointer-events-none">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0-9.75 6.75L2.25 6.75" />
                  </svg>
                </span>
                <input type="email" placeholder="gamer@example.com" value={email} onChange={e => setEmail(e.target.value)} required
                  className="zilla-icon-input w-full bg-white/5 border border-white/10 rounded-lg pl-10 pr-4 py-3
                             text-sm text-white placeholder-gray-600
                             focus:outline-none focus:border-[#00ff88]/60 focus:shadow-[0_0_0_3px_#00ff8818]
                             hover:border-white/20 transition-all duration-200" />
              </div>
            </div>

            {/* Password */}
            <div className="group">
              <label className="block text-xs text-gray-500 uppercase tracking-widest mb-1.5
                               group-focus-within:text-[#00ff88] transition-colors">
                Mật khẩu
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600
                                 group-focus-within:text-[#00ff88] transition-colors pointer-events-none">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                  </svg>
                </span>
                <input type={showPassword ? 'text' : 'password'} placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} minLength={6} required
                  className="zilla-icon-input zilla-password-input w-full bg-white/5 border border-white/10 rounded-lg pl-10 pr-10 py-3
                             text-sm text-white placeholder-gray-600
                             focus:outline-none focus:border-[#00ff88]/60 focus:shadow-[0_0_0_3px_#00ff8818]
                             hover:border-white/20 transition-all duration-200" />
                <button type="button" onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-300 transition-colors cursor-pointer"
                  tabIndex={-1}>
                  {showPassword ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.964-7.178Z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
              <p className="mb-3 text-xs uppercase tracking-widest text-gray-500">Ảnh đại diện (không bắt buộc)</p>
              <AvatarPicker value={avatar} onChange={setAvatar} />
            </div>

            {/* Terms */}
            <p className="text-xs text-gray-600 leading-relaxed">
              Bằng cách đăng ký, bạn đồng ý với{' '}
              <a href="#" className="text-[#00ff88] hover:text-[#00cfff] transition-colors">Điều khoản dịch vụ</a>
              {' '}và{' '}
              <a href="#" className="text-[#00ff88] hover:text-[#00cfff] transition-colors">Chính sách bảo mật</a>.
            </p>

            {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}

            {/* Submit button — xanh neon */}
            <button type="submit" disabled={submitting}
              className="relative w-full py-3 rounded-lg font-semibold text-sm tracking-widest uppercase
                         text-[#0a0a0f] overflow-hidden cursor-pointer
                         bg-gradient-to-r from-[#00ff88] to-[#00cfff]
                         shadow-[0_0_20px_#00ff8860]
                         hover:shadow-[0_0_32px_#00ff88aa,0_0_60px_#00cfff40]
                         hover:scale-[1.02] hover:brightness-110 active:scale-[0.98]
                         transition-all duration-200">
              <span className="relative z-10 flex items-center justify-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM4 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 10.374 21c-2.331 0-4.512-.645-6.374-1.766Z" />
                </svg>
                {submitting ? 'Đang đăng ký...' : 'Đăng ký'}
              </span>
            </button>
          </form>

          {/* Login link */}
          <p className="text-center text-xs text-gray-600 mt-6">
            Đã có tài khoản?{' '}
            <a href="/login" onClick={e => { e.preventDefault(); navigate('/login') }}
              className="text-[#00ff88] hover:text-[#00cfff] font-medium transition-colors">
              Đăng nhập ngay
            </a>
          </p>

        </div>
      </div>
    </div>
  )
}
