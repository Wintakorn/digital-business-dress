const Student = require('../models/Student');
const ViolationRecord = require('../models/ViolationRecord');
const asyncHandler = require('../utils/asyncHandler');
const { toDateKey } = require('../utils/date');
const { LEVELS } = require('../utils/constants');

// GET /api/dashboard/summary
exports.getSummary = asyncHandler(async (req, res) => {
  const today = toDateKey();
  const threshold = Number(process.env.POINT_THRESHOLD) || 30;
  const scopedStudentIds =
    req.user.role === 'TEACHER' && req.user.assignedRoom
      ? await Student.find({ room: req.user.assignedRoom }).distinct('_id')
      : null;
  const recordScope = scopedStudentIds ? { student: { $in: scopedStudentIds } } : {};
  const studentScope =
    req.user.role === 'TEACHER' && req.user.assignedRoom ? { room: req.user.assignedRoom } : {};

  const byLevelPipeline = (match = {}) => [
    { $match: { ...recordScope, ...match } },
    { $lookup: { from: 'students', localField: 'student', foreignField: '_id', as: 's' } },
    { $unwind: '$s' },
    { $group: { _id: '$s.level', count: { $sum: 1 }, totalPoints: { $sum: '$totalPoints' } } },
  ];

  // เติมทุกระดับชั้นให้ครบ แม้ยังไม่มีข้อมูล
  const fillLevels = (rows) =>
    LEVELS.map((level) => {
      const r = rows.find((x) => x._id === level);
      return { level, count: r ? r.count : 0, totalPoints: r ? r.totalPoints : 0 };
    });

  const [todayCount, byLevelAll, byLevelToday, topViolations, overThreshold, offenderIds] = await Promise.all([
    ViolationRecord.countDocuments({ ...recordScope, dateKey: today }),
    ViolationRecord.aggregate(byLevelPipeline()),
    ViolationRecord.aggregate(byLevelPipeline({ dateKey: today })),
    ViolationRecord.aggregate([
      ...(scopedStudentIds ? [{ $match: recordScope }] : []),
      { $unwind: '$violations' },
      {
        $group: {
          _id: '$violations.code',
          title: { $first: '$violations.title' },
          count: { $sum: 1 },
          totalPoints: { $sum: '$violations.points' },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 5 },
      { $project: { _id: 0, code: '$_id', title: 1, count: 1, totalPoints: 1 } },
    ]),
    Student.find({ ...studentScope, totalDeductedPoints: { $gt: threshold } })
      .sort({ totalDeductedPoints: -1 })
      .select('studentId prefix firstName lastName level room totalDeductedPoints'),
    ViolationRecord.distinct('student', recordScope),
  ]);

  res.json({
    success: true,
    data: {
      date: today,
      todayViolationCount: todayCount,
      totalOffenders: offenderIds.length,
      byLevel: fillLevels(byLevelAll),
      byLevelToday: fillLevels(byLevelToday),
      topViolations,
      pointThreshold: threshold,
      studentsOverThreshold: overThreshold,
    },
  });
});
