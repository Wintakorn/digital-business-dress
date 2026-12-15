const Student = require('../models/Student');
const ViolationRecord = require('../models/ViolationRecord');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');
const { LEVELS } = require('../utils/constants');

// GET /api/students?q=&level=&room=&page=&limit=
// q = ค้นหาจากรหัสนักศึกษา หรือ ชื่อ / นามสกุล
exports.getStudents = asyncHandler(async (req, res) => {
  const { q, level, room } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);

  const filter = {};
  if (level) filter.level = level;
  const effectiveRoom = req.user.role === 'TEACHER' && req.user.assignedRoom ? req.user.assignedRoom : room;
  if (effectiveRoom) filter.room = effectiveRoom;
  if (q && q.trim()) {
    const parts = q.trim().split(/\s+/).map(escapeRegex);
    const rx = (s) => new RegExp(s, 'i');
    if (parts.length === 1) {
      filter.$or = [
        { studentId: rx(parts[0]) },
        { firstName: rx(parts[0]) },
        { lastName: rx(parts[0]) },
      ];
    } else {
      // "สมชาย ใจดี" → ชื่อ + นามสกุล
      filter.$and = [{ firstName: rx(parts[0]) }, { lastName: rx(parts[1]) }];
    }
  }

  const [data, total] = await Promise.all([
    Student.find(filter).sort({ level: 1, room: 1, studentId: 1 }).skip((page - 1) * limit).limit(limit),
    Student.countDocuments(filter),
  ]);

  res.json({ success: true, total, page, pages: Math.ceil(total / limit), data });
});

// GET /api/students/:studentId  (ค้นหาด้วยรหัสนักศึกษา พร้อมประวัติการทำผิด)
exports.getStudentById = asyncHandler(async (req, res) => {
  const student = await Student.findOne({ studentId: req.params.studentId });
  if (!student) throw new ApiError(404, 'ไม่พบนักศึกษารหัสนี้');
  if (req.user.role === 'TEACHER' && req.user.assignedRoom && student.room !== req.user.assignedRoom) {
    throw new ApiError(403, `คุณดูข้อมูลได้เฉพาะห้อง ${req.user.assignedRoom}`);
  }

  const history = await ViolationRecord.find({ student: student._id })
    .sort({ date: -1 })
    .populate('recordedBy', 'fullName role');

  res.json({ success: true, data: { student, violationHistory: history } });
});

// POST /api/students/bulk   body: JSON Array  หรือ { "students": [...] }
// ถ้ามีรหัสนักศึกษาอยู่แล้ว จะอัปเดตข้อมูลพื้นฐาน (ไม่แตะ totalDeductedPoints)
exports.bulkImport = asyncHandler(async (req, res) => {
  const list = Array.isArray(req.body) ? req.body : req.body.students;
  if (!Array.isArray(list) || list.length === 0) {
    throw new ApiError(400, 'ต้องส่งข้อมูลเป็น JSON Array ของนักศึกษา');
  }
  if (list.length > 2000) throw new ApiError(400, 'นำเข้าได้ไม่เกิน 2,000 รายการต่อครั้ง');

  const errors = [];
  const ops = [];
  const seen = new Set();

  list.forEach((s, i) => {
    const row = i + 1;
    const studentId = String(s.studentId ?? '').trim();
    if (!studentId || !s.firstName || !s.lastName || !s.level || !s.room) {
      return errors.push({ row, studentId, message: 'ข้อมูลไม่ครบ (studentId, firstName, lastName, level, room)' });
    }
    if (!LEVELS.includes(s.level)) {
      return errors.push({ row, studentId, message: `level ต้องเป็น ${LEVELS.join(', ')}` });
    }
    if (seen.has(studentId)) {
      return errors.push({ row, studentId, message: 'รหัสนักศึกษาซ้ำในไฟล์ที่ส่งมา' });
    }
    seen.add(studentId);

    ops.push({
      updateOne: {
        filter: { studentId },
        update: {
          $set: {
            prefix: (s.prefix || '').trim(),
            firstName: String(s.firstName).trim(),
            lastName: String(s.lastName).trim(),
            level: s.level,
            room: String(s.room).trim(),
          },
          $setOnInsert: { studentId, totalDeductedPoints: 0 },
        },
        upsert: true,
      },
    });
  });

  let inserted = 0;
  let updated = 0;
  if (ops.length) {
    const result = await Student.bulkWrite(ops, { ordered: false });
    inserted = result.upsertedCount;
    updated = result.modifiedCount;
  }

  res.status(errors.length === list.length ? 400 : 201).json({
    success: errors.length < list.length,
    summary: { received: list.length, inserted, updated, failed: errors.length },
    errors,
  });
});
