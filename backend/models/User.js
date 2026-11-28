const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['client', 'lawyer', 'admin'], required: true },
  profilePic: { type: String, default: '' },
  languages: { type: [String], default: ['English'] },
  
  // Lawyer specific fields
  practiceArea: { type: String, default: '' },
  barNumber: { type: String, default: '' },
  experience: { type: Number, default: 0 },
  consultationFee: { type: Number, default: 1000 },
  isApproved: { type: Boolean, default: false }, // Requires admin approval
  rating: { type: Number, default: 5.0 },
  earnings: { type: Number, default: 0 }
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

module.exports = mongoose.model('User', userSchema);
