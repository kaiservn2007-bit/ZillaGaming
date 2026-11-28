const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const supabase = require('../db');
const userStore = require('../services/userStore');

async function ensureDefaultAccounts() {
  userStore.listUsers();
}

const generateToken = (user) => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured.');
  return jwt.sign(
    {
      user_id: user.user_id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const toPublicUser = user => ({
  user_id: user.user_id,
  full_name: user.full_name,
  email: user.email,
  role: user.role,
  avatar_url: user.avatar_url || null,
  created_at: user.created_at,
});

const login = async (req, res) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email và mật khẩu là bắt buộc.' });
    }
    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is not configured.');
      return res.status(503).json({ success: false, message: 'Dịch vụ đăng nhập chưa được cấu hình đầy đủ.' });
    }

    const user = userStore.findUserByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không đúng.' });
    }

    res.json({
      success: true,
      message: 'Đăng nhập thành công.',
      data: { token: generateToken(user), user: toPublicUser(user) },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Không thể xử lý đăng nhập lúc này.' });
  }
};

const register = async (req, res) => {
  try {
    const nameValue = req.body.full_name || req.body.name;
    const fullName = typeof nameValue === 'string' ? nameValue.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const avatarUrl = req.body.avatar_url;

    if (!fullName || !email || !password) {
      return res.status(400).json({ success: false, message: 'Họ tên, email và mật khẩu là bắt buộc.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Email không hợp lệ.' });
    }
    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is not configured.');
      return res.status(503).json({ success: false, message: 'Dịch vụ đăng ký chưa được cấu hình đầy đủ.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Mật khẩu phải có ít nhất 6 ký tự.' });
    }
    const validAvatar = avatarUrl == null || avatarUrl === ''
      || /^data:image\/(?:jpeg|png|webp);base64,/.test(avatarUrl)
      || /^(?:🎮|🎧|⌨️|🖱️|🕹️|👾)$/u.test(avatarUrl);
    if (avatarUrl !== undefined && (typeof avatarUrl !== 'string' || avatarUrl.length > 1500000 || !validAvatar)) {
      return res.status(400).json({ success: false, message: 'Ảnh đại diện không hợp lệ hoặc vượt quá dung lượng cho phép.' });
    }

    const userData = {
      user_id: crypto.randomUUID(),
      full_name: fullName,
      email,
      password_hash: await bcrypt.hash(password, 12),
      role: 'customer',
      avatar_url: avatarUrl || null,
      created_at: new Date().toISOString(),
    };
    const inserted = userStore.createUser(userData);
    if (!inserted) {
      return res.status(409).json({ success: false, message: 'Email đã được sử dụng.' });
    }

    res.status(201).json({
      success: true,
      message: 'Đăng ký thành công.',
      data: { token: generateToken(inserted), user: toPublicUser(inserted) },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ success: false, message: 'Không thể hoàn tất đăng ký lúc này.' });
  }
};

const getMe = async (req, res) => {
  try {
    const user = userStore.findUserById(req.user.user_id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Người dùng không tồn tại.' });
    }
    res.json({ success: true, data: toPublicUser(user) });
  } catch (err) {
    console.error('getMe error:', err);
    res.status(503).json({ success: false, message: 'Không thể tải thông tin tài khoản.' });
  }
};

const resetAccounts = async (req, res) => {
  try {
    await ensureDefaultAccounts();
    const { data: removedAccounts, error } = await supabase.rpc('reset_registered_customer_accounts');
    if (error) throw error;

    res.json({
      success: true,
      message: `Đã làm mới tài khoản. Lịch sử được giữ lại; ${removedAccounts || 0} tài khoản đăng ký đã được xóa.`,
      data: { removed_accounts: removedAccounts || 0 },
    });
  } catch (err) {
    console.error('resetAccounts error:', err);
    res.status(503).json({ success: false, message: 'Không thể làm mới tài khoản. Dữ liệu chưa được xác nhận là đã xóa.' });
  }
};

module.exports = { login, register, getMe, resetAccounts, ensureDefaultAccounts };
