import { NavLink, useNavigate } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import zillaLogo from '../assets/zillaGaming-fotor-bg-remover.png';
import { AvatarImage } from './MediaComponents';
import useUIStore from '../store/uiStore';

const navItems = [
  { to: '/', icon: '🛒', label: 'Cửa hàng Gaming Shop', roles: ['admin', 'agent', 'customer'] },
  { to: '/dashboard', icon: '📊', label: 'Dashboard thống kê', roles: ['admin', 'agent', 'customer'] },
  { to: '/tickets', icon: '🎫', label: 'Danh sách Ticket', roles: ['admin', 'agent', 'customer'] },
  { to: '/tickets/new', icon: '➕', label: 'Tạo Ticket mới', roles: ['admin', 'agent', 'customer'] },
  { to: '/agent-dashboard', icon: '🛠️', label: 'Giao diện Agent Shop', roles: ['admin', 'agent'] },
  { to: '/users', icon: '👥', label: 'Quản lý người dùng', roles: ['admin'] },
];

export default function Sidebar() {
  const { user, logout } = useAuthStore();
  const openProfileModal = useUIStore(state => state.openProfileModal);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const roleLabel = {
    admin: '👑 Quản trị viên',
    agent: '🛠️ Nhân viên',
    customer: '👤 Khách hàng',
  };

  const filteredNav = navItems.filter(item => item.roles.includes(user?.role));

  return (
    <aside className="sidebar" id="sidebar">
      <div className="sidebar-logo">
        <img src={zillaLogo} alt="" className="sidebar-logo-icon" style={{ objectFit: 'contain' }} />
        <div>
          <div className="sidebar-logo-text">Zilla Gaming</div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Hệ thống CSKH</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="sidebar-section-label">Điều hướng</div>
        {filteredNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="nav-item-icon">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}

        {user?.role !== 'customer' && (
          <>
            <div className="sidebar-section-label" style={{ marginTop: 16 }}>Phân công</div>
            <NavLink
              to="/tickets?assignee_id=me"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-icon">📋</span>
              <span>Ticket của tôi</span>
            </NavLink>
            <NavLink
              to="/tickets?assignee_id=unassigned"
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-icon">📤</span>
              <span>Chưa phân công</span>
            </NavLink>
          </>
        )}
      </nav>

      <div className="sidebar-user">
        <div className="user-card">
          <button type="button" className="user-avatar overflow-hidden p-0" onClick={openProfileModal} title="Hồ sơ & ảnh đại diện">
            <AvatarImage avatar={user?.avatar_url} name={user?.full_name} />
          </button>
          <div className="user-info">
            <div className="user-name">{user?.full_name}</div>
            <div className="user-role">{roleLabel[user?.role] || user?.role}</div>
          </div>
          <button type="button" onClick={handleLogout} title="Đăng xuất" className="border-0 bg-transparent text-lg text-gray-500 hover:text-rose-400">⏻</button>
        </div>
      </div>
    </aside>
  );
}
