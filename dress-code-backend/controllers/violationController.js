const fs = require('fs');
const Student = require('../models/Student');
const ViolationRecord = require('../models/ViolationRecord');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { toDateKey, isValidDateKey } = require('../utils/date');
const { STATUSES } = require('../utils/constants');
const escapeRegex = require('../utils/escapeRegex');

const removeFile = (file) => {
  if (file && file.path) fs.unlink(file.path, () => {});
};

const ensureRecordAccess = (record, user) => {
  if (user.role === 'TEACHER' && user.assignedRoom && record.student.room !== user.assignedRoom) {
    throw new ApiError(403, `คุณจัดการข้อมูลได้เฉพาะห้อง ${user.assignedRoom}`);
  }
};

// รับ violations ได้ทั้ง JSON string (multipart/form-data) และ array (application/json)
const parseViolations = (raw) => {
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      throw new ApiError(400, 'violations ต้องเป็น JSON Array ที่ถูกต้อง');
    }
  }
  if (!Array.isArray(list) || list.length === 0) {
    throw new ApiError(400, 'ต้องระบุ violations อย่างน้อย 1 รายการ');
  }
  return list.map((v, i) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
      throw new ApiError(400, `violations[${i}] ต้องเป็นข้อมูลรายการความผิด`);
    }
    const points = Number(v.points);
    const code = String(v.code || '').trim();
    const title = String(v.title || '').trim();
    if (!code || !title || !Number.isFinite(points) || points < 0) {
      throw new ApiError(400, `violations[${i}] ต้องมี code, title และ points (ตัวเลข ≥ 0)`);
    }
    return { code, title, points };
  });
};

// POST /api/violations   (multipart/form-data, รูปใน field "evidenceImage")
// fields: studentId, semester, violations(JSON string), note, date(optional)
exports.createViolation = asyncHandler(async (req, res) => {
  try {
    const { studentId, note } = req.body;
    const semester = req.body.semester || process.env.DEFAULT_SEMESTER;
    if (!studentId) throw new ApiError(400, 'กรุณาระบุ studentId');
    if (!semester) throw new ApiError(400, 'กรุณาระบุ semester');

    const violations = parseViolations(req.body.violations);
    const totalPoints = violations.reduce((sum, v) => sum + v.points, 0);

    const student = await Student.findOne({ studentId: String(studentId).trim() });
    if (!student) throw new ApiError(404, 'ไม่พบนักศึกษารหัสนี้');

    // จำกัดให้ครูที่ปรึกษาบันทึกได้เฉพาะห้องที่รับผิดชอบ
    if (req.user.role === 'TEACHER' && req.user.assignedRoom && req.user.assignedRoom !== student.room) {
      throw new ApiError(403, `คุณบันทึกได้เฉพาะห้อง ${req.user.assignedRoom}`);
    }

    const date = req.body.date ? new Date(req.body.date) : new Date();
    if (Number.isNaN(date.getTime())) throw new ApiError(400, 'รูปแบบ date ไม่ถูกต้อง');
    const dateKey = toDateKey(date);

    // เช็กบันทึกซ้ำ: นักศึกษาคนเดิม + วันเดียวกัน
    const dup = await ViolationRecord.exists({ student: student._id, dateKey });
    if (dup) throw new ApiError(409, `นักศึกษา ${student.studentId} ถูกบันทึกในวันที่ ${dateKey} แล้ว`);

    let record;
    try {
      record = await ViolationRecord.create({
        student: student._id,
        recordedBy: req.user._id,
        date,
        dateKey,
        semester,
        violations,
        totalPoints,
        evidenceImage: req.file ? `/uploads/${req.file.filename}` : null,
        note,
      });
    } catch (err) {
      // unique index ทำงาน (กรณีส่งซ้ำพร้อมกัน)
      if (err.code === 11000) throw new ApiError(409, `นักศึกษา ${student.studentId} ถูกบันทึกในวันที่ ${dateKey} แล้ว`);
      throw err;
    }

    // บวกคะแนนที่ถูกหักสะสม (atomic $inc) — ถ้าล้มเหลวให้ย้อนกลับบันทึก
    let updatedStudent;
    try {
      updatedStudent = await Student.findByIdAndUpdate(
        student._id,
        { $inc: { totalDeductedPoints: totalPoints } },
        { new: true }
      );
    } catch (err) {
      await record.deleteOne();
      throw err;
    }

    res.status(201).json({
      success: true,
      data: record,
      student: {
        studentId: updatedStudent.studentId,
        fullName: updatedStudent.fullName,
        totalDeductedPoints: updatedStudent.totalDeductedPoints,
      },
    });
  } catch (err) {
    removeFile(req.file); // ลบรูปที่อัปโหลดไว้ หากบันทึกไม่สำเร็จ
    throw err;
  }
});

// GET /api/violations?date=YYYY-MM-DD&level=&room=&status=&semester=&page=&limit=
exports.getViolations = asyncHandler(async (req, res) => {
  const { date, level, room, status, semester, q } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 100);

  const filter = {};
  if (date) {
    if (!isValidDateKey(date)) throw new ApiError(400, 'date ต้องอยู่ในรูปแบบ YYYY-MM-DD');
    filter.dateKey = date;
  }
  if (status) {
    if (!STATUSES.includes(status)) throw new ApiError(400, `status ต้องเป็น ${STATUSES.join(', ')}`);
    filter.status = status;
  }
  if (semester) filter.semester = semester;

  // ครูที่มี assignedRoom เห็นเฉพาะห้องตัวเอง
  const effectiveRoom = req.user.role === 'TEACHER' && req.user.assignedRoom ? req.user.assignedRoom : room;
  if (level || effectiveRoom || (q && q.trim())) {
    const sf = {};
    if (level) sf.level = level;
    if (effectiveRoom) sf.room = effectiveRoom;
    if (q && q.trim()) {
      const parts = q.trim().split(/\s+/).map(escapeRegex);
      if (parts.length === 1) {
        sf.$or = [
          { studentId: new RegExp(parts[0], 'i') },
          { firstName: new RegExp(parts[0], 'i') },
          { lastName: new RegExp(parts[0], 'i') },
        ];
      } else {
        sf.$or = [
          { studentId: new RegExp(parts.join('.*'), 'i') },
          { $and: [{ firstName: new RegExp(parts[0], 'i') }, { lastName: new RegExp(parts.slice(1).join(' '), 'i') }] },
        ];
      }
    }
    filter.student = { $in: await Student.find(sf).distinct('_id') };
  }

  const [data, total] = await Promise.all([
    ViolationRecord.find(filter)
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('student', 'studentId prefix firstName lastName level room totalDeductedPoints')
      .populate('recordedBy', 'fullName role'),
    ViolationRecord.countDocuments(filter),
  ]);

  res.json({ success: true, total, page, pages: Math.ceil(total / limit), data });
});

// PATCH /api/violations/:id/status   body: { "status": "ACKNOWLEDGED" }
exports.updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) throw new ApiError(400, `status ต้องเป็น ${STATUSES.join(', ')}`);

  const record = await ViolationRecord.findById(req.params.id)
    .populate('student', 'studentId firstName lastName level room');
  if (!record) throw new ApiError(404, 'ไม่พบรายการบันทึกนี้');
  ensureRecordAccess(record, req.user);

  record.status = status;
  await record.save();
  await record.populate('recordedBy', 'fullName role');

  res.json({ success: true, data: record });
});

// PATCH /api/violations/:id  body: { violations: [...], note: string }
exports.updateViolationRecord = asyncHandler(async (req, res) => {
  const violations = parseViolations(req.body.violations);
  const note = String(req.body.note || '').trim();
  if (note.length > 300) throw new ApiError(400, 'หมายเหตุต้องไม่เกิน 300 ตัวอักษร');
  const totalPoints = violations.reduce((sum, item) => sum + item.points, 0);

  const record = await ViolationRecord.findById(req.params.id)
    .populate('student', 'studentId prefix firstName lastName level room totalDeductedPoints');
  if (!record) throw new ApiError(404, 'ไม่พบรายการบันทึกนี้');
  ensureRecordAccess(record, req.user);

  const oldVersion = record.__v;
  const versionFilter = oldVersion === undefined ? { __v: { $exists: false } } : { __v: oldVersion };
  const previous = {
    violations: record.violations.map((item) => ({
      code: item.code,
      title: item.title,
      points: item.points,
    })),
    totalPoints: record.totalPoints,
    note: record.note,
  };
  const updated = await ViolationRecord.findOneAndUpdate(
    { _id: record._id, ...versionFilter },
    {
      $set: { violations, totalPoints, note },
      $inc: { __v: 1 },
    },
    { new: true, runValidators: true }
  );
  if (!updated) throw new ApiError(409, 'รายการนี้ถูกแก้ไขจากที่อื่นแล้ว กรุณาโหลดข้อมูลใหม่');

  const pointsDifference = totalPoints - previous.totalPoints;
  try {
    const studentUpdate = await Student.updateOne(
      { _id: record.student._id },
      { $inc: { totalDeductedPoints: pointsDifference } }
    );
    if (studentUpdate.matchedCount !== 1) throw new Error('ไม่พบนักศึกษาที่เชื่อมกับรายการนี้');
  } catch (error) {
    try {
      const rollback = await ViolationRecord.updateOne(
        { _id: updated._id, __v: updated.__v },
        { $set: previous, $inc: { __v: 1 } }
      );
      if (rollback.matchedCount !== 1) {
        throw new Error('ไม่สามารถย้อนการแก้ไขรายการความผิดได้');
      }
    } catch (rollbackError) {
      throw new Error(`อัปเดตคะแนนนักศึกษาไม่สำเร็จ และย้อนรายการไม่สำเร็จ: ${rollbackError.message}`, {
        cause: error,
      });
    }
    throw error;
  }

  const [freshRecord, freshStudent] = await Promise.all([
    ViolationRecord.findById(updated._id)
      .populate('student', 'studentId prefix firstName lastName level room totalDeductedPoints')
      .populate('recordedBy', 'fullName role'),
    Student.findById(record.student._id).select('totalDeductedPoints'),
  ]);
  if (!freshRecord || !freshStudent) throw new Error('บันทึกการแก้ไขแล้ว แต่โหลดข้อมูลล่าสุดกลับมาไม่สำเร็จ');
  res.json({
    success: true,
    data: freshRecord,
    student: {
      studentId: record.student.studentId,
      totalDeductedPoints: freshStudent.totalDeductedPoints,
    },
  });
});
