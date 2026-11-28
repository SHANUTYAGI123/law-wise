const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  clientId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  fileName: { 
    type: String, 
    required: true 
  },
  fileUrl: { 
    type: String, 
    default: '' 
  },
  extractedText: { 
    type: String, 
    default: '' 
  },
  status: {
    type: String,
    enum: ['processing', 'completed', 'failed'],
    default: 'completed'
  },
  error: {
    type: String,
    default: null
  },
  errorCode: {
    type: String,
    default: null
  },
  assignedLawyerId: {
    type: String,
    default: null
  },
  assignedLawyerName: {
    type: String,
    default: 'Private (Only Me)'
  },
  analysis: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  chatHistory: [{
    sender: { 
      type: String, 
      enum: ['client', 'ai'], 
      required: true 
    },
    message: { 
      type: String, 
      required: true 
    },
    createdAt: { 
      type: Date, 
      default: Date.now 
    }
  }]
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

reportSchema.index({ clientId: 1, createdAt: -1 });
reportSchema.index({ status: 1 });

module.exports = mongoose.model('Report', reportSchema);
