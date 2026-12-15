const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES } = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password: { type: String, required: true, minlength: 6, select: false }, // เก็บเป็น hash
    fullName: { type: String, required: true, trim: true },
    role: { type: String, enum: ROLES, default: 'STAFF', required: true },
    assignedRoom: { type: String, trim: true, default: null }, // เช่น 'ปวช.1/1'
  },
  { timestamps: true }
);

// Hash รหัสผ่านก่อนบันทึกทุกครั้งที่มีการแก้ไข
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
