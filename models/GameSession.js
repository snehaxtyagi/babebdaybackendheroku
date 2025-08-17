const mongoose = require('mongoose');

const gameSessionSchema = new mongoose.Schema({
  game_type: {
    type: String,
    enum: ['memory', 'trivia', 'match'],
    required: true
  },
  score: {
    type: Number,
    required: true
  },
  total_questions: {
    type: Number,
    required: true
  },
  answers: [{
    question_index: Number,
    selected_answer: Number,
    correct_answer: Number,
    is_correct: Boolean,
    time_taken: Number // in seconds
  }],
  completion_time: {
    type: Number // total time in seconds
  },
  date_played: {
    type: Date,
    default: Date.now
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

module.exports = mongoose.model('GameSession', gameSessionSchema);
