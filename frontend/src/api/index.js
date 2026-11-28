import axios from 'axios';
import { clearAuthStorage } from '../store/accountSessions';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: thêm JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: xử lý lỗi 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthenticationRequest = /\/auth\/(?:login|register)/.test(error.config?.url || '');
    if (error.response?.status === 401 && !error.config?.skipAuthRedirect && !isAuthenticationRequest) {
      clearAuthStorage();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ============================================================
// Auth API
// ============================================================
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => api.post('/auth/register', data),
  getMe: (skipAuthRedirect = false) => api.get('/auth/me', { skipAuthRedirect }),
  resetAccounts: (token) => api.post('/auth/reset-accounts', {}, {
    headers: { Authorization: `Bearer ${token}` },
  }),
};

export const categoryAPI = {
  getAll: () => api.get('/categories'),
};

// ============================================================
// Tickets API
// ============================================================
export const ticketAPI = {
  getAll: (params) => api.get('/tickets', { params }),
  getById: (ticketId) => api.get(`/tickets/${ticketId}`),
  create: (data) => api.post('/tickets', data, { timeout: 120000 }),
  update: (ticketId, data) => api.put(`/tickets/${ticketId}`, data),
  delete: (ticketId) => api.delete(`/tickets/${ticketId}`),
  cleanupAll: () => api.delete('/tickets/cleanup'),
  cleanupCompleted: () => api.delete('/tickets/cleanup/completed'),
  getComments: (ticketId) => api.get(`/tickets/${ticketId}/comments`),
  addComment: (ticketId, data) => api.post(`/tickets/${ticketId}/comments`, data, { timeout: 120000 }),
  deleteComment: (commentId) => api.delete(`/comments/${commentId}`),
};

// ============================================================
// AI API
// ============================================================
export const aiAPI = {
  summarize: (ticketId) => api.post(`/ai/summarize/${ticketId}`),
  suggest: (ticketId) => api.post(`/ai/suggest/${ticketId}`),
  models: () => api.get('/ai/models'),
  classifyTicket: (data) => api.post('/ai/classify-ticket', data, { timeout: 90000 }),
  diagnoseTicket: (data) => api.post('/ai/diagnose-ticket', data, { timeout: 90000 }),
  chat: (data) => api.post('/ai/chat', data, { timeout: 90000 }),
};

// ============================================================
// Users API
// ============================================================
export const userAPI = {
  getAll: () => api.get('/users'),
  updateAvatar: (avatar_url) => api.put('/users/me/avatar', { avatar_url }),
  create: (data) => api.post('/users', data),
  update: (userId, data) => api.put(`/users/${userId}`, data),
  delete: (userId) => api.delete(`/users/${userId}`),
};

// ============================================================
// Stats API
// ============================================================
export const statsAPI = {
  getDashboard: () => api.get('/stats/dashboard'),
};

export default api;
