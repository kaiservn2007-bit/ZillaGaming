const jwt = require('jsonwebtoken');
const userStore = require('../services/userStore');

/**
 * Middleware xác thực JWT token
 * Yêu cầu header: Authorization: Bearer <token>
 */
const authenticate = async (req, res, next) => {
  if (!process.env.JWT_SECRET) {
    return res.status(503).json({
      success: false,
      message: 'Dịch vụ xác thực chưa được cấu hình đầy đủ.',
    });
  }

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Không có token xác thực. Vui lòng đăng nhập.',
    });
  }

  const token = authHeader.split(' ')[1];
  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token đã hết hạn. Vui lòng đăng nhập lại.',
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Token không hợp lệ.',
    });
  }

  try {
    const user = userStore.findUserById(decoded.user_id);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Tài khoản không còn tồn tại. Vui lòng đăng nhập lại.' });
    }
    req.user = {
      user_id: user.user_id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
    };
    return next();
  } catch (err) {
    console.error('Authentication user lookup failed:', err);
    return res.status(500).json({ success: false, message: 'Không thể xác thực tài khoản lúc này.' });
  }
};

module.exports = { authenticate };
