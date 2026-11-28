const STORAGE_KEY = 'zillaSavedAccounts';
const MAX_SAVED_ACCOUNTS = 12;

export const DEFAULT_ACCOUNTS = [
  { email: 'admin@zillagaming.vn', full_name: 'Quản trị viên ZillaGaming', role: 'admin', avatar_url: '👾' },
  { email: 'agent@zillagaming.vn', full_name: 'Nhân viên Hỗ trợ', role: 'agent', avatar_url: '🎧' },
  { email: 'customer@zillagaming.vn', full_name: 'Khách hàng ZillaGaming', role: 'customer', avatar_url: '🎮' },
];

export function clearAuthStorage() {
  for (const storage of [localStorage, sessionStorage]) {
    storage.removeItem('token');
    storage.removeItem('user');
    storage.removeItem(STORAGE_KEY);
  }
}

export function readSavedAccounts() {
  try {
    const accounts = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(accounts) ? accounts.filter(account => account?.email && account?.token) : [];
  } catch (error) {
    console.error('Không thể đọc danh sách tài khoản đã lưu:', error);
    return [];
  }
}

export function writeSavedAccounts(accounts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts.slice(0, MAX_SAVED_ACCOUNTS)));
}

export function saveAccountSession(user, token) {
  if (!user?.email || !token) return readSavedAccounts();
  const accounts = readSavedAccounts().filter(account => account.email !== user.email);
  accounts.unshift({ ...user, token, saved_at: new Date().toISOString() });
  writeSavedAccounts(accounts);
  return accounts;
}

export function removeSavedAccount(email) {
  const accounts = readSavedAccounts().filter(account => account.email !== email);
  writeSavedAccounts(accounts);
  return accounts;
}

export function clearSavedAccounts() {
  localStorage.removeItem(STORAGE_KEY);
}
