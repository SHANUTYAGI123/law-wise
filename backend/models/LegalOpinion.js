const mongoose = require('mongoose');

const recommendationSchema = new mongoose.Schema({
  name: { type: String }, // e.g. Action item title or step
  title: { type: String },
  actionItem: { type: String },
  dosage: { type: String }, // backward compatibility
  timeline: { type: String }, // e.g. "Within 7 business days"
  frequency: { type: String }, // backward compatibility
  duration: { type: String }, // e.g. "Immediate"
  details: { type: String } // e.g. "Serve notice under Section 138"
}, { _id: false });

const legalOpinionSchema = new mongoose.Schema({
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true },
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  lawyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: Date, default: Date.now },
  legalAssessment: { type: String, required: true },
  recommendations: [recommendationSchema],
  notes: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('LegalOpinion', legalOpinionSchema);
