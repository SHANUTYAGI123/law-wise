const mongoose = require('mongoose');

const recommendationSchema = new mongoose.Schema({
  name: { type: String },
  title: { type: String },
  actionItem: { type: String },
  dosage: { type: String },
  timeline: { type: String },
  frequency: { type: String },
  duration: { type: String },
  details: { type: String }
}, { _id: false });

const legalOpinionSchema = new mongoose.Schema({
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true },
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  lawyerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: Date, default: Date.now },
  legalAssessment: { type: String, required: true },
  recommendations: [recommendationSchema],
  notes: { type: String, default: '' }
}, { 
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: (doc, ret) => {
      ret.id = ret._id;
      return ret;
    }
  }
});

module.exports = mongoose.model('LegalOpinion', legalOpinionSchema);
