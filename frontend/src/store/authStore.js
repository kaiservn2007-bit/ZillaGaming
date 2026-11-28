import { create } from 'zustand';
import { authAPI } from '../api';
import { clearAuthStorage, clearSavedAccounts, readSavedAccounts, removeSavedAccount, saveAccountSession } from './accountSessions';

let initialUser = null;
try {
  initialUser = JSON.parse(localStorage.getItem('user') || 'null');
} catch (error) {
  console.error('Không thể đọc phiên đăng nhập đã lưu:', error);
}

const useAuthStore = create((set, get) => ({
  user: initialUser,
  token: localStorage.getItem('token') || null,
  isAuthenticated: !!localStorage.getItem('token'),
  savedAccounts: readSavedAccounts(),
  loading: false,
  error: null,

  login: async (credentials) => {
    set({ loading: true, error: null });
    try {
      const res = await authAPI.login(credentials);
      const { token, user } = res.data.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      const savedAccounts = saveAccountSession(user, token);
      set({ user, token, savedAccounts, isAuthenticated: true, loading: false });
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.message
        || 'Không thể kết nối máy chủ đăng nhập. Kiểm tra backend đang chạy tại cổng 5000 rồi thử lại.';
      set({ loading: false, error: message });
      return { success: false, message };
    }
  },

  logout: () => {
    for (const storage of [localStorage, sessionStorage]) {
      storage.removeItem('token');
      storage.removeItem('user');
    }
    set({ user: null, token: null, isAuthenticated: false });
  },

  switchAccount: async (account) => {
    if (!account?.token) return { success: false, message: 'Tài khoản này chưa đăng nhập trên thiết bị. Hãy đăng nhập một lần để bật chuyển đổi nhanh.' };
    const previousToken = localStorage.getItem('token');
    const previousUser = localStorage.getItem('user');
    localStorage.setItem('token', account.token);
    try {
      const res = await authAPI.getMe(true);
      const user = res.data.data;
      localStorage.setItem('user', JSON.stringify(user));
      const savedAccounts = saveAccountSession(user, account.token);
      set({ user, token: account.token, savedAccounts, isAuthenticated: true });
      return { success: true, user };
    } catch (err) {
      if (err.response?.status === 401) {
        clearAuthStorage();
        set({ user: null, token: null, isAuthenticated: false, savedAccounts: [] });
        return { success: false, message: err.response.data?.message || 'Phiên tài khoản đã hết hạn. Hãy đăng nhập lại.' };
      }
      if (previousToken) localStorage.setItem('token', previousToken);
      else localStorage.removeItem('token');
      if (previousUser) localStorage.setItem('user', previousUser);
      else localStorage.removeItem('user');
      const savedAccounts = removeSavedAccount(account.email);
      set({ savedAccounts });
      return { success: false, message: err.response?.data?.message || 'Phiên tài khoản đã hết hạn. Hãy đăng nhập lại.' };
    }
  },

  removeSavedAccount: (email) => set({ savedAccounts: removeSavedAccount(email) }),
  clearSavedAccounts: () => {
    clearSavedAccounts();
    set({ savedAccounts: [] });
  },

  fetchMe: async () => {
    try {
      const res = await authAPI.getMe();
      const user = res.data.data;
      localStorage.setItem('user', JSON.stringify(user));
      const token = get().token || localStorage.getItem('token');
      const savedAccounts = token ? saveAccountSession(user, token) : get().savedAccounts;
      set({ user, token, savedAccounts, isAuthenticated: true });
    } catch {
      get().logout();
    }
  },

  isAdmin: () => get().user?.role === 'admin',
  isAgent: () => get().user?.role === 'agent',
  isAgentOrAdmin: () => ['admin', 'agent'].includes(get().user?.role),
}));

export default useAuthStore;
