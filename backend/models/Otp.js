const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  otpHash: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 300, // MongoDB automatically deletes this document after 5 minutes ie 5*60 seconds
  },
});

module.exports = mongoose.models.Otp || mongoose.model('Otp', otpSchema);