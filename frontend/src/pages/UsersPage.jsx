import { useState, useEffect } from 'react';
import { userAPI } from '../api';
import { RoleBadge } from '../components/Badges';
import { getInitials } from '../utils';
import useUIStore from '../store/uiStore';
import useAuthStore from '../store/authStore';

const ROLE_OPTIONS = [
  { value: 'admin', label: '👑 Quản trị viên' },
  { value: 'agent', label: '🛠️ Nhân viên' },
  { value: 'customer', label: '👤 Khách hàng' },
];

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role: 'agent' });
  const [submitting, setSubmitting] = useState(false);
  const toast = useUIStore();
  const currentUser = useAuthStore(state => state.user);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await userAPI.getAll();
      setUsers(res.data.data);
    } catch {
      toast.error('Lỗi', 'Không thể tải danh sách người dùng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await userAPI.create(form);
      toast.success('Tạo người dùng thành công');
      setShowModal(false);
      setForm({ full_name: '', email: '', password: '', role: 'agent' });
      fetchUsers();
    } catch (err) {
      toast.error('Lỗi', err.response?.data?.message || 'Không thể tạo người dùng');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Xóa tài khoản ${user.full_name}? Thao tác này không thể hoàn tác.`)) return;
    try {
      await userAPI.delete(user.user_id);
      toast.success('Đã xóa tài khoản');
      fetchUsers();
    } catch (err) {
      toast.error('Lỗi', err.response?.data?.message || 'Không thể xóa tài khoản');
    }
  };

  return (
    <div className="page-wrapper">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1>👥 Quản lý người dùng</h1>
          <p style={{ marginTop: 4 }}>{users.length} người dùng trong hệ thống</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setShowModal(true)}
          id="btn-create-user"
        >
          ➕ Thêm người dùng
        </button>
      </div>

      {/* Users Table */}
      <div className="card">
        {loading ? (
          <div className="loading-state">
            <div className="spinner" />
            <p>Đang tải...</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Email</th>
                  <th>Vai trò</th>
                  <th>Ngày tạo</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.user_id} id={`user-row-${user.user_id}`}>
                    <td>
                      <div className="flex items-center gap-2">
                        <div
                          className="user-avatar"
                          style={{
                            width: 32, height: 32, fontSize: '0.75rem',
                          }}
                        >
                          {getInitials(user.full_name)}
                        </div>
                        <span style={{
                          color: 'var(--text-primary)',
                          fontWeight: 600,
                        }}>
                          {user.full_name}
                        </span>
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td><RoleBadge role={user.role} /></td>
                    <td style={{ color: 'var(--text-muted)' }}>
                      {new Date(user.created_at).toLocaleDateString('vi-VN')}
                    </td>
                    <td>
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDelete(user)}
                        disabled={String(user.user_id) === String(currentUser?.user_id)}
                        id={`btn-delete-user-${user.user_id}`}
                      >
                        🗑️ Xóa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create User Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">➕ Thêm người dùng mới</h2>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}>✕</button>
            </div>

            <form onSubmit={handleCreate} id="create-user-form">
              <div className="form-group">
                <label className="form-label required" htmlFor="user-full-name">Họ và tên</label>
                <input
                  id="user-full-name"
                  className="form-control"
                  type="text"
                  value={form.full_name}
                  onChange={e => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Nguyễn Văn A"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label required" htmlFor="user-email">Email</label>
                <input
                  id="user-email"
                  className="form-control"
                  type="email"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="email@support.vn"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label required" htmlFor="user-password">Mật khẩu</label>
                <input
                  id="user-password"
                  className="form-control"
                  type="password"
                  value={form.password}
                  onChange={e => setForm({ ...form, password: e.target.value })}
                  placeholder="Tối thiểu 6 ký tự"
                  required
                  minLength={6}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="user-role">Vai trò</label>
                <select
                  id="user-role"
                  className="form-control"
                  value={form.role}
                  onChange={e => setForm({ ...form, role: e.target.value })}
                >
                  {ROLE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              <div className="flex gap-3 justify-between mt-4">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting} id="btn-submit-user">
                  {submitting ? '⏳ Đang tạo...' : '✅ Tạo người dùng'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
