/**
 * Middleware kiểm tra quyền theo role
 * Sử dụng: authorize('admin') hoặc authorize('admin', 'agent')
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Chưa xác thực.',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Bạn không có quyền thực hiện thao tác này. Yêu cầu role: ${roles.join(', ')}.`,
      });
    }

    next();
  };
};

module.exports = { authorize };
