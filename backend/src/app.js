require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();

// ============================================================
// Middleware
// ============================================================
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Request logger (development)
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
    next();
  });
}

// ============================================================
// Routes
// ============================================================
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/tickets', require('./routes/ticket.routes'));
app.use('/api/categories', require('./routes/category.routes'));
app.use('/api/comments', require('./routes/comment.routes'));
app.use('/api/users', require('./routes/user.routes'));
app.use('/api/ai', require('./routes/ai.routes'));
app.use('/api/stats', require('./routes/stats.routes'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Hệ thống hoạt động bình thường',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} không tồn tại.` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  const status = err.status === 413 || err.statusCode === 413 ? 413 : 500;
  res.status(status).json({
    success: false,
    message: status === 413
      ? 'Tệp đính kèm vượt quá giới hạn 50 MB. Vui lòng giảm dung lượng rồi thử lại.'
      : 'Lỗi server không xác định.',
  });
});

// ============================================================
// Start Server
// ============================================================
const PORT = process.env.PORT || 5000;
const { ensureDefaultAccounts } = require('./controllers/auth.controller');

app.listen(PORT, () => {
  console.log(`\n🚀 Server đang chạy tại: http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🌍 Môi trường: ${process.env.NODE_ENV || 'development'}\n`);

  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET chưa được cấu hình; các API cần đăng nhập sẽ trả về lỗi cấu hình cho đến khi bổ sung biến này.');
  }

  ensureDefaultAccounts()
    .then(() => console.log('Đã kiểm tra các tài khoản mặc định.'))
    .catch(error => {
      console.error('Không thể khởi tạo tài khoản mặc định:', error.message);
    });
});

module.exports = app;
