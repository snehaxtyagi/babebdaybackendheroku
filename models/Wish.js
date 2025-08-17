const mongoose = require('mongoose');

const wishSchema = new mongoose.Schema({
  wish_text: {
    type: String,
    required: true,
    maxLength: 500
  },
  category: {
    type: String,
    required: true,
    enum: ['Love & Romance', 'Dreams & Goals', 'Family & Home', 'Travel & Adventure', 'Career & Success', 'World Peace']
  },
  user_info: {
    type: String,
    default: 'Anonymous'
  },
  status: {
    type: String,
    enum: ['active', 'fulfilled', 'archived'],
    default: 'active'
  },
  created_at: {
    type: Date,
    default: Date.now
  },
  updated_at: {
    type: Date,
    default: Date.now
  },
  tags: [String],
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  }
});

module.exports = mongoose.model('Wish', wishSchema);
