require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const connectDB = require('./config/db');
const seedAdmin = require('./config/seedAdmin');
const { notFound, errorHandler } = require('./middlewares/errorHandler');

const app = express();

const origins = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins.length ? origins : true }));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// เปิดให้เข้าถึงรูปหลักฐาน เช่น http://localhost:5000/uploads/xxxx.jpg
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (_req, res) => res.json({ success: true, message: 'Dress Code API is running' }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/students', require('./routes/studentRoutes'));
app.use('/api/violations', require('./routes/violationRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/follow-ups', require('./routes/followUpRoutes'));

app.use(notFound);
app.use(errorHandler);

const start = async () => {
  if (!process.env.JWT_SECRET) throw new Error('ไม่พบ JWT_SECRET ในไฟล์ .env');
  await connectDB();
  await seedAdmin();
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`🚀 Server running on http://localhost:${port}`));
};

start().catch((err) => {
  console.error('❌ Failed to start server:', err.message);
  process.exit(1);
});
