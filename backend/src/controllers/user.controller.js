const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const userStore = require('../services/userStore');

const toPublicUser = ({ password_hash, ...user }) => user;

const getUsers = async (req, res) => {
  try {
    let data = userStore.listUsers();
    if (req.user.role !== 'admin') {
      data = data.filter(user => ['agent', 'admin'].includes(user.role))
        .sort((a, b) => a.full_name.localeCompare(b.full_name));
    } else {
      data.sort((a, b) => b.created_at.localeCompare(a.created_at));
    }
    res.json({ success: true, data: data.map(toPublicUser) });
  } catch (err) {
    console.error('getUsers error:', err);
    res.status(500).json({ success: false, message: 'Lỗi server.' });
  }
};

const createUser = async (req, res) => {
  try {
    const fullName = (req.body.full_name || req.body.name || '').trim();
    const { password, role } = req.body;
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (!fullName || !email || !password || !role) {
      return res.status(400).json({ success: false, message: 'Thiếu thông tin bắt buộc.' });
    }
    if (!['admin', 'agent', 'customer'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Role không hợp lệ.' });
    }

    const data = userStore.createUser({
      user_id: crypto.randomUUID(),
      full_name: fullName,
      email,
      password_hash: await bcrypt.hash(password, 12),
      role,
      avatar_url: null,
      created_at: new Date().toISOString(),
    });
    if (!data) return res.status(409).json({ success: false, message: 'Email đã tồn tại.' });

    res.status(201).json({ success: true, message: 'Tạo user thành công.', data: toPublicUser(data) });
  } catch (err) {
    console.error('createUser error:', err);
    res.status(500).json({ success: false, message: 'Lỗi server.' });
  }
};

const updateUser = async (req, res) => {
  try {
    const { id: userId } = req.params;
    const updates = {};
    const fullName = req.body.full_name || req.body.name;
    const { role } = req.body;

    if (fullName !== undefined) {
      if (!fullName.trim()) {
        return res.status(400).json({ success: false, message: 'Họ tên không được để trống.' });
      }
      updates.full_name = fullName.trim();
    }
    if (role !== undefined) {
      if (!['admin', 'agent', 'customer'].includes(role)) {
        return res.status(400).json({ success: false, message: 'Role không hợp lệ.' });
      }
      updates.role = role;
    }
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'Không có thay đổi.' });
    }

    const data = userStore.updateUser(userId, updates);
    if (!data) {
      return res.status(404).json({ success: false, message: 'User không tồn tại.' });
    }

    res.json({ success: true, message: 'Cập nhật user thành công.', data: toPublicUser(data) });
  } catch (err) {
    console.error('updateUser error:', err);
    res.status(500).json({ success: false, message: 'Lỗi server.' });
  }
};

const updateMyAvatar = async (req, res) => {
  try {
    const { avatar_url: avatarUrl } = req.body;
    if (typeof avatarUrl !== 'string' || avatarUrl.length > 1500000) {
      return res.status(400).json({ success: false, message: 'Ảnh đại diện không hợp lệ hoặc vượt quá dung lượng cho phép.' });
    }
    if (!/^data:image\/(?:jpeg|png|webp);base64,/.test(avatarUrl) && !/^(?:🎮|🎧|⌨️|🖱️|🕹️|👾)$/u.test(avatarUrl)) {
      return res.status(400).json({ success: false, message: 'Ảnh đại diện chỉ được là ảnh hoặc avatar Gamer có sẵn.' });
    }

    const data = userStore.updateUser(req.user.user_id, { avatar_url: avatarUrl });
    if (!data) {
      return res.status(404).json({ success: false, message: 'Người dùng không tồn tại.' });
    }

    res.json({ success: true, message: 'Đã cập nhật ảnh đại diện.', data: toPublicUser(data) });
  } catch (err) {
    console.error('updateMyAvatar error:', err);
    res.status(500).json({ success: false, message: 'Không thể lưu ảnh đại diện.' });
  }
};

const deleteUser = async (req, res) => {
  try {
    const { id: userId } = req.params;
    if (userId === req.user.user_id) {
      return res.status(400).json({ success: false, message: 'Không thể xóa tài khoản của chính mình.' });
    }

    const deleted = userStore.deleteUser(userId);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'User không tồn tại.' });
    }

    res.json({ success: true, message: 'User đã được xóa.' });
  } catch (err) {
    console.error('deleteUser error:', err);
    res.status(500).json({ success: false, message: 'Lỗi server.' });
  }
};

module.exports = { getUsers, createUser, updateUser, updateMyAvatar, deleteUser };
