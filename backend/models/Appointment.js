const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  lawyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  slotId: { type: mongoose.Schema.Types.ObjectId, ref: 'Slot', required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  status: { 
    type: String, 
    enum: ['pending', 'accepted', 'rejected', 'completed', 'cancelled'], 
    default: 'pending' 
  },
  caseDescription: { type: String, required: true },
  aiPracticeAreaSuggestion: { type: String, default: '' },
  
  // Razorpay payment details
  paymentId: { type: String, default: '' },
  paymentStatus: { 
    type: String, 
    enum: ['pending', 'paid', 'refunded'], 
    default: 'pending' 
  },
  
  // Post-consultation AI notes
  aiSummary: { type: String, default: '' },
  followUpReminder: { type: String, default: '' },
  cancellationReason: { type: String, default: '' }
}, { 
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: (doc, ret) => {
      ret.id = ret._id;
      ret.client = ret.clientId;
      ret.lawyer = ret.lawyerId;
      return ret;
    }
  }
});

appointmentSchema.index({ clientId: 1, createdAt: -1 });
appointmentSchema.index({ lawyerId: 1, createdAt: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
