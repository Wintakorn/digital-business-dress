const mongoose = require('mongoose');

const parentFollowUpSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    scheduledAt: { type: Date, required: true, index: true },
    parentName: { type: String, trim: true, default: '', maxlength: 120 },
    parentPhone: { type: String, trim: true, default: '', maxlength: 30 },
    reason: { type: String, trim: true, required: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['SCHEDULED', 'COMPLETED', 'CANCELLED'],
      default: 'SCHEDULED',
      index: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ParentFollowUp', parentFollowUpSchema);
