import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import useAuthStore from '../store/authStore';
import useUIStore from '../store/uiStore';
import { AvatarImage } from './MediaComponents';

export default function Navbar() {
  const { user } = useAuthStore();
  const openProfileModal = useUIStore(state => state.openProfileModal);
  const navigate = useNavigate();
  const [greeting, setGreeting] = useState('');
  const [currentTime, setCurrentTime] = useState('');

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting('Chào buổi sáng');
    else if (hour < 18) setGreeting('Chào buổi chiều');
    else setGreeting('Chào buổi tối');

    const interval = setInterval(() => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
    }, 1000);
    
    // Initial call
    setCurrentTime(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
    
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="topbar">
      <div className="flex items-center gap-4">
        <div>
          <h2 className="topbar-title" style={{ color: 'var(--text-primary)', marginBottom: '2px' }}>
            {greeting}, {user?.full_name} 👋
          </h2>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Hôm nay là {new Date().toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} • {currentTime}
          </div>
        </div>
      </div>

      <div className="topbar-actions">
        <button type="button" onClick={openProfileModal} title="Hồ sơ & ảnh đại diện"
          className="h-10 w-10 overflow-hidden rounded-full border-2 border-[#00ff88]/30 hover:border-[#00ff88]">
          <AvatarImage avatar={user?.avatar_url} name={user?.full_name} />
        </button>
        {user?.role === 'customer' && (
          <button
            className="btn btn-primary btn-sm"
            onClick={() => navigate('/tickets/new')}
            style={{ borderRadius: '20px' }}
          >
            ➕ Tạo ticket mới
          </button>
        )}
        <div style={{ position: 'relative' }}>
          <button className="btn btn-ghost btn-icon" style={{ borderRadius: '50%', background: 'var(--bg-input)' }}>
            <span style={{ fontSize: '1.2rem' }}>🔔</span>
            <span
              style={{
                position: 'absolute',
                top: 2,
                right: 2,
                width: 10,
                height: 10,
                background: 'var(--priority-urgent)',
                borderRadius: '50%',
                border: '2px solid var(--bg-card)'
              }}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
