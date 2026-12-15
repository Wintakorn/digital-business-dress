const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../utils/constants');

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });

// POST /api/auth/register  (เฉพาะ ADMIN เป็นผู้สร้างบัญชีผู้ใช้)
exports.register = asyncHandler(async (req, res) => {
  const { username, password, fullName, role, assignedRoom } = req.body;
  if (!username || !password || !fullName) {
    throw new ApiError(400, 'กรุณาระบุ username, password และ fullName');
  }
  if (role && !ROLES.includes(role)) throw new ApiError(400, `role ต้องเป็น ${ROLES.join(', ')}`);

  const user = await User.create({ username, password, fullName, role, assignedRoom });
  res.status(201).json({ success: true, data: user });
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) throw new ApiError(400, 'กรุณาระบุ username และ password');

  const user = await User.findOne({ username: username.toLowerCase().trim() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'username หรือ password ไม่ถูกต้อง');
  }

  res.json({ success: true, token: signToken(user), user });
});

// GET /api/auth/me
exports.me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user });
});
