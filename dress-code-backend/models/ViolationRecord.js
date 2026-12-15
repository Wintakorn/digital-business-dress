const mongoose = require('mongoose');
const { STATUSES } = require('../utils/constants');

const violationItemSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    points: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const violationRecordSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now, required: true },
    // วันที่รูปแบบ YYYY-MM-DD (เวลาไทย) ใช้ทำ unique index กันบันทึกซ้ำรายวัน
    dateKey: { type: String, required: true },
    semester: { type: String, required: true, trim: true }, // เช่น '2/2569'
    violations: {
      type: [violationItemSchema],
      validate: [(v) => v.length > 0, 'ต้องระบุรายการความผิดอย่างน้อย 1 รายการ'],
    },
    totalPoints: { type: Number, required: true, min: 0 },
    evidenceImage: { type: String, default: null }, // path เช่น /uploads/xxx.jpg
    note: { type: String, trim: true, default: '' },
    status: { type: String, enum: STATUSES, default: 'PENDING' },
  },
  { timestamps: true }
);

// ป้องกันบันทึกซ้ำ: นักศึกษาคนเดิม + วันเดียวกัน (ระดับฐานข้อมูล กัน race condition)
violationRecordSchema.index({ student: 1, dateKey: 1 }, { unique: true });
violationRecordSchema.index({ dateKey: 1 });
violationRecordSchema.index({ status: 1 });

module.exports = mongoose.model('ViolationRecord', violationRecordSchema);
