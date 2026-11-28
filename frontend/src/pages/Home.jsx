import { useState } from 'react'
import { Link } from 'react-router-dom'
import useAuthStore from '../store/authStore'
import useUIStore from '../store/uiStore'
import { AvatarImage } from '../components/MediaComponents'
import zillaLogo from '../assets/zillaGaming-fotor-bg-remover.png'

// ─── Product images ───────────────────────────────────────────────────────────
import imgPCGaming    from '../assets/28409-bo-pc-gaming-ryzen-7-7800x3d-ram-32gb-rtx-5060-8gb.jpg'
import imgMonitor     from '../assets/ASUS ROG 27.webp'
import imgPS5         from '../assets/playstation_5_pro.jpg'
import imgKeyboard    from '../assets/Bàn phím Razer Huntsman V3.webp'
import imgMouse       from '../assets/1068873576_chuot_gaming_logitech_g_pro_x_superlight.jpg'
import imgHeadset     from '../assets/steelseries_arctis_nova_7_64_964116e6ed.webp'
import imgXbox        from '../assets/xbox_seriesX.jpg'
import imgPCOffice    from '../assets/PcVănphong.jpg'
import imgROGExtreme  from '../assets/ASUS Extreme.webp'

// ─── Data ────────────────────────────────────────────────────────────────────

const NAV_ITEMS = [
  {
    label: 'PC',
    children: ['PC Gaming', 'PC Văn phòng', 'PC Đồ hoạ', 'Workstation'],
  },
  {
    label: 'Màn hình',
    children: ['Màn hình Gaming', 'Màn hình 4K', 'Màn hình Cong', 'Màn hình Văn phòng'],
  },
  {
    label: 'Console',
    children: ['PlayStation 5', 'Xbox Series X', 'Nintendo Switch', 'Phụ kiện Console'],
  },
  {
    label: 'Game Trigger',
    children: ['Tay cầm', 'Bàn phím cơ', 'Chuột Gaming', 'Tai nghe Gaming'],
  },
]

const PRODUCTS = [
  { id: 1, sku: 'ZG-PC5060', name: 'PC Gaming RTX 5060 RGB',           price: '85.000.000₫', badge: 'Hot',  image: imgPCGaming   },
  { id: 2, sku: 'ZG-MON27', name: 'Màn hình ASUS ROG 27" 240Hz',      price: '18.500.000₫', badge: 'Mới',  image: imgMonitor    },
  { id: 3, sku: 'ZG-PS5SLIM', name: 'PlayStation 5 Slim',              price: '13.990.000₫', badge: null,   image: imgPS5        },
  { id: 4, sku: 'ZG-RAZERHV3', name: 'Bàn phím Razer Huntsman V3',     price: '4.200.000₫',  badge: 'Sale', image: imgKeyboard   },
  { id: 5, sku: 'ZG-LOGIGPX', name: 'Chuột Logitech G Pro X Superlight', price: '2.850.000₫', badge: null, image: imgMouse },
  { id: 6, sku: 'ZG-SSNOVA7', name: 'Tai nghe SteelSeries Arctis Nova', price: '3.600.000₫', badge: 'Mới',  image: imgHeadset },
  { id: 7, sku: 'ZG-XBOXSX', name: 'Xbox Series X Halo Bundle',        price: '15.500.000₫', badge: null, image: imgXbox },
  { id: 8, sku: 'ZG-PCOFFICE', name: 'PC Văn phòng GIPCO i5 Gen 14',   price: '18.000.000₫', badge: 'Sale', image: imgPCOffice },
  { id: 9, sku: 'ZG-PC4090', name: 'PC ASUS ROG Extreme RTX 4090',     price: '120.000.000₫', badge: 'Hot', image: imgROGExtreme },
]

const BADGE_STYLES = {
  Hot:  'bg-rose-500/90 text-white',
  Mới:  'bg-[#00ff88]/90 text-[#0a0a0f]',
  Sale: 'bg-amber-400/90 text-[#0a0a0f]',
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function NavItem({ label, children }) {
  const [open, setOpen] = useState(false)

  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {/* Trigger */}
      <button
        className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-gray-400
                   hover:text-white transition-colors duration-150 cursor-pointer select-none"
      >
        {label}
        <svg
          className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown */}
      <div
        className={`absolute top-full left-1/2 -translate-x-1/2 mt-1 w-48
                    bg-[#16171f] border border-white/10 rounded-xl shadow-2xl
                    overflow-hidden z-50
                    transition-all duration-200 origin-top
                    ${open ? 'opacity-100 scale-y-100 pointer-events-auto' : 'opacity-0 scale-y-95 pointer-events-none'}`}
      >
        {/* tiny arrow */}
        <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[#16171f] border-l border-t border-white/10 rotate-45" />

        <ul className="py-1.5">
          {children.map(item => (
            <li key={item}>
              <a
                href="#"
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-400
                           hover:text-[#00ff88] hover:bg-[#00ff88]/8 transition-colors duration-150"
              >
                <span className="w-1 h-1 rounded-full bg-[#00ff88]/50 flex-shrink-0" />
                {item}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function ProductCard({ product }) {
  const [hovered, setHovered] = useState(false)

  return (
    <div
      className="zilla-product-card group relative bg-[#111118] rounded-2xl border border-white/5
                 hover:border-[#00ff88]/30 transition-all duration-300
                 hover:shadow-[0_0_30px_#00ff8815] overflow-hidden flex flex-col
                 snap-start shrink-0 sm:shrink"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Badge */}
      {product.badge && (
        <span className={`absolute top-3 left-3 z-10 text-[11px] font-bold px-2 py-0.5 rounded-full ${BADGE_STYLES[product.badge]}`}>
          {product.badge}
        </span>
      )}

      {/* Product image */}
      <div className="zilla-product-image relative overflow-hidden bg-[#1a1b24]">
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {/* Overlay tint on hover */}
        <div className="absolute inset-0 bg-[#00ff88]/0 group-hover:bg-[#00ff88]/5 transition-colors duration-300" />
        {/* Neon scan line on hover */}
        <div className={`absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-[#00ff88]/60 to-transparent
                         transition-all duration-500 ${hovered ? 'top-1/2' : '-top-1'}`} />
      </div>

      {/* Info */}
      <div className="zilla-product-info flex flex-col flex-1 p-4 gap-2">
        <h3 className="text-sm font-medium text-gray-200 leading-snug group-hover:text-white transition-colors line-clamp-2">
          {product.name}
        </h3>
        <span className="text-[11px] text-gray-500">Mã: <span className="font-mono text-[#00d4ff]">{product.sku}</span></span>

        <div className="zilla-product-footer flex items-center justify-between mt-auto pt-2">
          <span className="zilla-product-price text-base font-bold text-[#00ff88]">{product.price}</span>

          <button
            className="zilla-add-to-cart flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5
                       rounded-lg text-[10px] sm:text-xs font-semibold
                       bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20
                       hover:bg-[#00ff88] hover:text-[#0a0a0f] hover:border-transparent
                       hover:shadow-[0_0_14px_#00ff8860]
                       transition-all duration-200 cursor-pointer"
          >
            <svg className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round"
                    d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z" />
            </svg>
            <span className="hidden xs:inline sm:inline">Thêm vào giỏ</span>
            <span className="sm:hidden">Thêm</span>
          </button>
        </div>
        <Link
          to={`/create-ticket?product=${encodeURIComponent(product.sku)}`}
          className="mt-2 rounded-lg border border-[#00d4ff]/20 bg-[#00d4ff]/[0.04] px-3 py-2 text-center text-xs font-semibold text-[#00d4ff] transition hover:border-[#00d4ff]/50 hover:bg-[#00d4ff]/10"
        >
          Cần hỗ trợ sản phẩm này
        </Link>
      </div>
    </div>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function Home() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { isAuthenticated, user, logout } = useAuthStore()
  const openProfileModal = useUIStore(state => state.openProfileModal)
  const username = user?.full_name || ''

  function handleLogout() {
    logout()
  }

  return (
    <div className="zilla-shop-page min-h-screen bg-[#0a0a0f] flex flex-col">

      {/* ── HEADER ── */}
      <header className="zilla-shop-header sticky top-0 z-40 bg-[#0a0a0f]/90 backdrop-blur-md border-b border-white/[0.06]">
        <div className="zilla-header-inner h-20">

          {/* Logo */}
          <Link to="/" className="zilla-header-logo flex items-center gap-1 shrink-0">
            <div className="w-20 h-20 flex items-center justify-center overflow-hidden shrink-0">
              <img src={zillaLogo} alt="Zilla Gaming"
                   className="w-full h-full object-contain scale-[1.85] drop-shadow-[0_0_10px_#00cfff60]" />
            </div>
            <span className="text-xl font-extrabold uppercase -ml-1" style={{fontFamily:'Orbitron, sans-serif'}}>
              <span className="text-white">Zilla </span>
              <span className="text-[#00ff88]">Gaming</span>
            </span>
          </Link>

          {/* Desktop Nav — centred */}
          <nav className="zilla-category-nav hidden md:flex items-center gap-1 mx-auto">
            {NAV_ITEMS.map(item => (
              <NavItem key={item.label} label={item.label} children={item.children} />
            ))}
          </nav>

          {/* Right side */}
          <div className="zilla-header-actions ml-auto md:ml-0 flex items-center gap-3">

            {/* Cart icon */}
            <button aria-label="Giỏ hàng" className="zilla-cart-button p-2 text-gray-500 hover:text-white transition-colors cursor-pointer">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round"
                      d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z" />
              </svg>
              <span className="zilla-cart-badge w-4 h-4 rounded-full bg-[#00ff88] text-[#0a0a0f]
                               text-[9px] font-bold flex items-center justify-center leading-none">
                3
              </span>
            </button>

            {/* Helpdesk button */}
            <Link
              to="/create-ticket"
              className="zilla-support-link hidden sm:flex px-3 py-1.5 rounded-lg text-sm font-medium
                         text-[#00ff88] border border-[#00ff88]/30 bg-[#00ff88]/8
                         hover:bg-[#00ff88]/15 hover:border-[#00ff88]/60
                         hover:shadow-[0_0_14px_#00ff8830]
                         transition-all duration-200"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round"
                      d="M16.712 4.33a9.027 9.027 0 0 1 1.652 1.306c.51.51.944 1.064 1.306 1.652M16.712 4.33l-3.448 4.138m3.448-4.138a9.014 9.014 0 0 0-9.424 0M19.67 7.288l-4.138 3.448m4.138-3.448a9.014 9.014 0 0 1 0 9.424m-4.138-5.976a3.736 3.736 0 0 0-.88-1.388 3.737 3.737 0 0 0-1.388-.88m2.268 2.268a3.765 3.765 0 0 1 0 2.528m-2.268-4.796a9.014 9.014 0 0 0-9.424 0m9.424 0-3.448 4.138M4.33 7.288l4.138 3.448M4.33 7.288a9.014 9.014 0 0 0 0 9.424m4.138-5.976a3.738 3.738 0 0 0 0 2.528m0 0a3.737 3.737 0 0 0 .88 1.388c.388.388.84.704 1.388.88m-2.268-2.268L4.33 16.712m6.19 2.358a9.027 9.027 0 0 1-1.652-1.306 9.028 9.028 0 0 1-1.306-1.652m0 0 4.138-3.448" />
              </svg>
              Hỗ trợ
            </Link>

            {/* Auth zone */}
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={openProfileModal}
                  title="Hồ sơ & ảnh đại diện"
                  className="w-9 h-9 rounded-full overflow-hidden
                             ring-2 ring-white/10 hover:ring-[#00ff88]/60 hover:scale-105
                             cursor-pointer transition-all duration-200 shrink-0
                             shadow-[0_0_14px_#00ff8840]"
                >
                  <AvatarImage avatar={user?.avatar_url} name={username} />
                </button>
                <button type="button" onClick={handleLogout} title="Đăng xuất"
                  className="rounded-lg border border-white/10 px-2.5 py-2 text-sm text-gray-400 hover:border-rose-400/40 hover:text-rose-300">⏻</button>
              </div>
            ) : (
              /* ── Chưa đăng nhập: nút Login + Register ── */
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-4 py-1.5 rounded-lg text-sm font-medium text-gray-300
                             border border-white/10 bg-white/5
                             hover:bg-white/10 hover:text-white hover:border-white/20
                             transition-all duration-200"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-1.5 rounded-lg text-sm font-semibold text-[#0a0a0f]
                             bg-gradient-to-r from-[#00ff88] to-[#00cfff]
                             shadow-[0_0_14px_#00ff8850]
                             hover:shadow-[0_0_22px_#00ff88aa] hover:scale-[1.03]
                             active:scale-[0.97] transition-all duration-200"
                >
                  Đăng ký
                </Link>
              </div>
            )}

            {/* Mobile hamburger */}
            <button
              className="md:hidden p-1.5 text-gray-400 hover:text-white transition-colors cursor-pointer"
              onClick={() => setMobileMenuOpen(v => !v)}
            >
              {mobileMenuOpen
                ? <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                : <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" /></svg>
              }
            </button>
          </div>
        </div>

        <nav className="zilla-admin-nav border-t border-white/[0.05] bg-[#0d0d14]">
            <Link to="/dashboard" className="zilla-admin-nav-link">Dashboard thống kê</Link>
            <Link to="/tickets" className="zilla-admin-nav-link">Danh sách Ticket</Link>
            {['admin', 'agent'].includes(user?.role) && (
              <Link to="/agent-dashboard" className="zilla-admin-nav-link">Agent Workspace</Link>
            )}
            {user?.role === 'admin' && (
              <Link to="/users" className="zilla-admin-nav-link">Quản lý Users</Link>
            )}
        </nav>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-white/[0.06] bg-[#111118] px-4 py-3 space-y-1">

            {/* ── Auth zone mobile ── */}
            {!isAuthenticated ? (
              <div className="flex gap-2 mb-3">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl
                             text-sm font-medium text-gray-300 border border-white/15 bg-white/5
                             hover:bg-white/10 hover:text-white transition-all duration-150"
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15M12 9l-3 3m0 0 3 3m-3-3h12.75" />
                  </svg>
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl
                             text-sm font-semibold text-[#0a0a0f]
                             bg-gradient-to-r from-[#00ff88] to-[#00cfff]
                             shadow-[0_0_14px_#00ff8840] active:scale-[0.98] transition-all duration-150"
                >
                  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM4 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 10.374 21c-2.331 0-4.512-.645-6.374-1.766Z" />
                  </svg>
                  Đăng ký
                </Link>
              </div>
            ) : (
              /* Đã đăng nhập — hiện info + nút đăng xuất */
              <div className="flex items-center justify-between px-3 py-2.5 mb-2 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#00ff88] to-[#00cfff]
                                  flex items-center justify-center text-sm font-bold text-[#0a0a0f] shrink-0">
                    {username.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white leading-none">{username}</p>
                    <p className="text-[10px] text-gray-600 mt-0.5">Thành viên</p>
                  </div>
                </div>
                <button
                  onClick={() => { handleLogout(); setMobileMenuOpen(false) }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                             text-rose-400 border border-rose-500/20 bg-rose-500/10
                             hover:bg-rose-500/20 transition-all duration-150 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15M12 9l-3 3m0 0 3 3m-3-3h12.75" />
                  </svg>
                  Đăng xuất
                </button>
              </div>
            )}

            {/* Divider */}
            <div className="h-px bg-white/[0.06]" />

            <div className="grid grid-cols-2 gap-1 py-2">
              <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm text-gray-300 hover:bg-white/5">Dashboard thống kê</Link>
              <Link to="/tickets" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm text-gray-300 hover:bg-white/5">Danh sách Ticket</Link>
              {['admin', 'agent'].includes(user?.role) && (
                <Link to="/agent-dashboard" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm text-gray-300 hover:bg-white/5">Giao diện Agent Shop</Link>
              )}
              {user?.role === 'admin' && (
                <Link to="/users" onClick={() => setMobileMenuOpen(false)} className="rounded-lg px-3 py-2 text-sm text-gray-300 hover:bg-white/5">Quản lý Người dùng</Link>
              )}
            </div>

            {/* Nút Hỗ trợ */}
            <Link
              to="/create-ticket"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2.5 my-1 rounded-xl text-sm font-semibold
                         text-[#0a0a0f] bg-gradient-to-r from-[#00ff88] to-[#00cfff]
                         shadow-[0_0_14px_#00ff8840] active:scale-[0.98] transition-all duration-150"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round"
                      d="M16.712 4.33a9.027 9.027 0 0 1 1.652 1.306c.51.51.944 1.064 1.306 1.652M16.712 4.33l-3.448 4.138m3.448-4.138a9.014 9.014 0 0 0-9.424 0M19.67 7.288l-4.138 3.448m4.138-3.448a9.014 9.014 0 0 1 0 9.424m-4.138-5.976a3.736 3.736 0 0 0-.88-1.388 3.737 3.737 0 0 0-1.388-.88m2.268 2.268a3.765 3.765 0 0 1 0 2.528m-2.268-4.796a9.014 9.014 0 0 0-9.424 0m9.424 0-3.448 4.138M4.33 7.288l4.138 3.448M4.33 7.288a9.014 9.014 0 0 0 0 9.424m4.138-5.976a3.738 3.738 0 0 0 0 2.528m0 0a3.737 3.737 0 0 0 .88 1.388c.388.388.84.704 1.388.88m-2.268-2.268L4.33 16.712m6.19 2.358a9.027 9.027 0 0 1-1.652-1.306 9.028 9.028 0 0 1-1.306-1.652m0 0 4.138-3.448" />
              </svg>
              Hỗ trợ / Tạo Ticket
            </Link>

            {/* Divider */}
            <div className="h-px bg-white/[0.06]" />

            {/* Nav items */}
            {NAV_ITEMS.map(item => (
              <div key={item.label}>
                <p className="text-xs font-semibold text-[#00ff88] uppercase tracking-widest px-2 pt-3 pb-1">
                  {item.label}
                </p>
                {item.children.map(child => (
                  <a
                    key={child}
                    href="#"
                    className="block px-4 py-2 text-sm text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                  >
                    {child}
                  </a>
                ))}
              </div>
            ))}
          </div>
        )}
      </header>

      {/* ── HERO BANNER ── */}
      <section className="relative overflow-hidden bg-[#0d0d14] border-b border-white/[0.06]">
        {/* glow blobs */}
        <div className="absolute -top-20 -left-20 w-96 h-96 bg-[#00ff88]/8 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute -bottom-20 -right-20 w-96 h-96 bg-[#00cfff]/8 rounded-full blur-[100px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 flex flex-col items-center text-center gap-4 relative">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium
                           bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20 tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00ff88] animate-pulse" />
            Khuyến mãi mùa hè — Giảm đến 40%
          </span>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight tracking-tight">
            <span className="text-white">Nâng cấp trải nghiệm </span><br className="hidden sm:block" />
            <span className="text-[#00ff88]">Gaming</span><span className="text-white"> dành cho bạn</span>
          </h2>
          <p className="text-gray-500 text-sm sm:text-base max-w-lg">
            Thiết bị hiệu năng cao, phụ kiện xịn sò — mọi thứ bạn cần cho một setup đỉnh.
          </p>
          <div className="flex gap-3 mt-2">
            <button className="px-5 py-2.5 rounded-xl text-sm font-semibold
                               bg-gradient-to-r from-[#00ff88] to-[#00cfff] text-[#0a0a0f]
                               shadow-[0_0_20px_#00ff8850] hover:shadow-[0_0_32px_#00ff88aa]
                               hover:scale-[1.03] active:scale-[0.98] transition-all duration-200 cursor-pointer">
              Khám phá ngay
            </button>
            <button className="px-5 py-2.5 rounded-xl text-sm font-semibold text-gray-300
                               bg-white/5 border border-white/10 hover:bg-white/10 hover:text-white
                               transition-all duration-200 cursor-pointer">
              Xem khuyến mãi
            </button>
          </div>
        </div>
      </section>

      {/* ── MAIN ── */}
      <main className="zilla-home-main flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12">

        {/* Section heading */}
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs text-[#00ff88] uppercase tracking-widest font-semibold mb-1">Dành cho bạn</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">Sản phẩm nổi bật</h2>
          </div>
          <a href="#" className="hidden sm:flex items-center gap-1 text-sm text-gray-500 hover:text-[#00ff88] transition-colors">
            Xem tất cả
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </a>
        </div>

        {/* Product grid — mobile: horizontal scroll, desktop: grid */}
        <div className="zilla-product-grid">
          {PRODUCTS.map(product => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        {/* Mobile "xem tất cả" */}
        <div className="sm:hidden mt-6 text-center">
          <a href="#" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#00ff88] transition-colors">
            Xem tất cả sản phẩm
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </a>
        </div>
      </main>

      {/* ── FOOTER ── */}
      <footer className="border-t border-white/[0.06] bg-[#0d0d14] mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

          {/* Top row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mb-8">
            {/* Brand */}
            <div className="flex items-center gap-1">
              <div className="w-16 h-16 flex items-center justify-center overflow-hidden shrink-0">
                <img src={zillaLogo} alt="Zilla Gaming" className="w-full h-full object-contain scale-[1.85] drop-shadow-[0_0_6px_#00cfff50]" />
              </div>
              <span className="text-sm font-bold uppercase -ml-1" style={{fontFamily:'Orbitron, sans-serif'}}>
                <span className="text-white">Zilla </span>
                <span className="text-[#00ff88]">Gaming</span>
              </span>
            </div>

            {/* Links */}
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-600">
              {['Giới thiệu', 'Chính sách bảo hành', 'Liên hệ', 'Tuyển dụng'].map(link => (
                <a key={link} href="#" className="hover:text-gray-400 transition-colors">{link}</a>
              ))}
            </div>
          </div>

          {/* Divider */}
          <div className="h-px bg-white/[0.06] mb-6" />

          {/* Bottom row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-gray-700">
            <p>© 2026 Zilla Gaming. Tất cả các quyền được bảo lưu.</p>

            {/* Social icons */}
            <div className="flex items-center gap-3">
              {/* Facebook */}
              <a href="#" aria-label="Facebook"
                 className="text-gray-600 hover:text-[#1877f2] transition-colors duration-200">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073Z"/>
                </svg>
              </a>

              {/* Discord */}
              <a href="#" aria-label="Discord"
                 className="text-gray-600 hover:text-[#5865f2] transition-colors duration-200">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.015.043.03.056a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z"/>
                </svg>
              </a>

              {/* YouTube */}
              <a href="#" aria-label="YouTube"
                 className="text-gray-600 hover:text-[#ff0000] transition-colors duration-200">
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814ZM9.545 15.568V8.432L15.818 12l-6.273 3.568Z"/>
                </svg>
              </a>
            </div>

            <p className="flex items-center gap-1.5">
              <svg className="w-3.5 h-3.5 text-gray-600 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
              </svg>
              69/68 Đặng Thùy Trâm, Phường Bình Lợi Trung, TP. Hồ Chí Minh
            </p>
          </div>
        </div>
      </footer>

    </div>
  )
}
