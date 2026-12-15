const Student = require('../models/Student');
const ParentFollowUp = require('../models/ParentFollowUp');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const FOLLOW_UP_STATUSES = ['SCHEDULED', 'COMPLETED', 'CANCELLED'];

const scopedStudentIds = async (user) => {
  if (user.role !== 'TEACHER' || !user.assignedRoom) return null;
  return Student.find({ room: user.assignedRoom }).distinct('_id');
};

exports.getFollowUps = asyncHandler(async (req, res) => {
  const { status, studentId } = req.query;
  const filter = {};
  if (status) {
    if (!FOLLOW_UP_STATUSES.includes(status)) throw new ApiError(400, 'สถานะนัดหมายไม่ถูกต้อง');
    filter.status = status;
  }
  if (studentId) {
    const student = await Student.findOne({ studentId: String(studentId).trim() }).select('_id');
    if (!student) return res.json({ success: true, data: [] });
    filter.student = student._id;
  }
  const allowedStudents = await scopedStudentIds(req.user);
  if (allowedStudents) {
    if (filter.student && !allowedStudents.some((id) => String(id) === String(filter.student))) {
      throw new ApiError(403, 'คุณดูข้อมูลได้เฉพาะห้องที่รับผิดชอบ');
    }
    filter.student = filter.student || { $in: allowedStudents };
  }

  const data = await ParentFollowUp.find(filter)
    .sort({ scheduledAt: 1 })
    .limit(200)
    .populate('student', 'studentId prefix firstName lastName level room totalDeductedPoints')
    .populate('createdBy', 'fullName role');
  res.json({ success: true, data });
});

exports.createFollowUp = asyncHandler(async (req, res) => {
  const { studentId, scheduledAt, parentName, parentPhone, reason } = req.body;
  const student = await Student.findOne({ studentId: String(studentId || '').trim() });
  if (!student) throw new ApiError(404, 'ไม่พบนักศึกษารหัสนี้');
  if (req.user.role === 'TEACHER' && req.user.assignedRoom && student.room !== req.user.assignedRoom) {
    throw new ApiError(403, `คุณจัดการนัดหมายได้เฉพาะห้อง ${req.user.assignedRoom}`);
  }

  const date = new Date(scheduledAt);
  if (!scheduledAt || Number.isNaN(date.getTime())) throw new ApiError(400, 'กรุณาระบุวันและเวลานัดหมายให้ถูกต้อง');
  if (date.getTime() <= Date.now()) throw new ApiError(400, 'วันและเวลานัดหมายต้องอยู่ในอนาคต');
  if (!String(reason || '').trim()) throw new ApiError(400, 'กรุณาระบุเหตุผลในการนัดหมาย');

  const followUp = await ParentFollowUp.create({
    student: student._id,
    scheduledAt: date,
    parentName: String(parentName || '').trim(),
    parentPhone: String(parentPhone || '').trim(),
    reason: String(reason).trim(),
    createdBy: req.user._id,
  });
  await followUp.populate([
    { path: 'student', select: 'studentId prefix firstName lastName level room totalDeductedPoints' },
    { path: 'createdBy', select: 'fullName role' },
  ]);
  res.status(201).json({ success: true, data: followUp });
});

exports.updateFollowUpStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!FOLLOW_UP_STATUSES.includes(status)) throw new ApiError(400, 'สถานะนัดหมายไม่ถูกต้อง');

  const filter = { _id: req.params.id };
  const allowedStudents = await scopedStudentIds(req.user);
  if (allowedStudents) filter.student = { $in: allowedStudents };

  const followUp = await ParentFollowUp.findOneAndUpdate(
    filter,
    { status },
    { new: true, runValidators: true }
  )
    .populate('student', 'studentId prefix firstName lastName level room totalDeductedPoints')
    .populate('createdBy', 'fullName role');
  if (!followUp) throw new ApiError(404, 'ไม่พบนัดหมายนี้');

  res.json({ success: true, data: followUp });
});

exports.updateFollowUp = asyncHandler(async (req, res) => {
  const { scheduledAt, parentName, parentPhone, reason } = req.body;
  const date = new Date(scheduledAt);
  if (!scheduledAt || Number.isNaN(date.getTime())) throw new ApiError(400, 'กรุณาระบุวันและเวลานัดหมายให้ถูกต้อง');
  if (date.getTime() <= Date.now()) throw new ApiError(400, 'วันและเวลานัดหมายต้องอยู่ในอนาคต');
  if (!String(reason || '').trim()) throw new ApiError(400, 'กรุณาระบุเหตุผลในการนัดหมาย');

  const filter = { _id: req.params.id, status: 'SCHEDULED' };
  const allowedStudents = await scopedStudentIds(req.user);
  if (allowedStudents) filter.student = { $in: allowedStudents };

  const followUp = await ParentFollowUp.findOneAndUpdate(
    filter,
    {
      $set: {
        scheduledAt: date,
        parentName: String(parentName || '').trim(),
        parentPhone: String(parentPhone || '').trim(),
        reason: String(reason).trim(),
      },
    },
    { new: true, runValidators: true }
  )
    .populate('student', 'studentId prefix firstName lastName level room totalDeductedPoints')
    .populate('createdBy', 'fullName role');

  if (!followUp) throw new ApiError(404, 'ไม่พบนัดหมายที่ยังแก้ไขได้');
  res.json({ success: true, data: followUp });
});
