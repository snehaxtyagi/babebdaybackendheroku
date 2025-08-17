const mongoose = require('mongoose');

const voiceMessageSchema = new mongoose.Schema({
  url: {
    type: String,
    required: true
  },
  cloudinary_id: {
    type: String,
    required: true
  },
  title: {
    type: String,
    default: 'Voice Message'
  },
  duration_seconds: {
    type: Number,
    required: true
  },
  file_size: {
    type: Number
  },
  creation_date: {
    type: Date,
    default: Date.now
  },
  transcription: {
    type: String,
    default: ''
  },
  play_count: {
    type: Number,
    default: 0
  },
  ip_address: {
    type: String
  },
  user_agent: {
    type: String
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('VoiceMessage', voiceMessageSchema);
