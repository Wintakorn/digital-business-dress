const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// ตรวจ JWT จาก header:  Authorization: Bearer <token>
const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) throw new ApiError(401, 'กรุณาเข้าสู่ระบบ (ไม่พบ token)');

  let decoded;
  try {
    decoded = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
  } catch {
    throw new ApiError(401, 'token ไม่ถูกต้องหรือหมดอายุ');
  }

  const user = await User.findById(decoded.id);
  if (!user) throw new ApiError(401, 'ไม่พบผู้ใช้งานนี้ในระบบ');
  req.user = user;
  next();
});

// ตรวจสิทธิ์ตาม Role เช่น authorize('ADMIN', 'TEACHER')
const authorize = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, 'คุณไม่มีสิทธิ์ใช้งานส่วนนี้'));
  }
  next();
};

module.exports = { protect, authorize };
