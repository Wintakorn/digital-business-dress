const mongoose = require('mongoose');
const { LEVELS } = require('../utils/constants');

const studentSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, unique: true, trim: true },
    prefix: { type: String, trim: true, default: '' }, // นาย / นางสาว / ด.ช. ...
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    level: { type: String, enum: LEVELS, required: true },
    room: { type: String, required: true, trim: true }, // รูปแบบเต็ม เช่น 'ปวช.1/1'
    totalDeductedPoints: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

studentSchema.index({ level: 1, room: 1 });
studentSchema.index({ firstName: 1, lastName: 1 });
studentSchema.virtual('fullName').get(function () {
  return `${this.prefix || ''}${this.firstName} ${this.lastName}`.trim();
});
studentSchema.set('toJSON', { virtuals: true, transform: (_d, r) => { delete r.__v; delete r.id; return r; } });

module.exports = mongoose.model('Student', studentSchema);
