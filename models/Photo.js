const mongoose = require('mongoose');

const photoSchema = new mongoose.Schema({
  url: {
    type: String,
    required: true
  },
  cloudinary_id: {
    type: String,
    required: true
  },
  category: {
    type: String,
    enum: ['memories', 'selfies', 'trips', 'funny', 'cute', 'all'],
    default: 'memories'
  },
  caption: {
    type: String,
    default: ''
  },
  loved: {
    type: Boolean,
    default: false
  },
  upload_date: {
    type: Date,
    default: Date.now
  },
  file_size: {
    type: Number
  },
  dimensions: {
    width: Number,
    height: Number
  },
  tags: [{
    type: String
  }],
  ip_address: {
    type: String
  },
  user_agent: {
    type: String
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Photo', photoSchema);
