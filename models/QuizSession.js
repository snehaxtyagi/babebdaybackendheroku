const mongoose = require('mongoose');

const quizSessionSchema = new mongoose.Schema({
  session_id: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  total_questions: {
    type: Number,
    required: true
  },
  questions_answered: {
    type: Number,
    required: true
  },
  final_score: {
    type: Number,
    required: true
  },
  accuracy_percentage: {
    type: Number,
    required: true
  },
  time_taken: {
    type: Number,
    default: 0
  },
  quiz_completed: {
    type: Boolean,
    default: false
  },
  // ✅ ENHANCED: Detailed answer tracking
  answers: [{
    question_id: {
      type: Number,
      required: true
    },
    question_text: {
      type: String,
      required: true
    },
    selected_answer_index: {
      type: Number,
      required: true // 0, 1, 2, 3 for options A, B, C, D
    },
    selected_answer_text: {
      type: String,
      required: true // Actual text of selected option
    },
    correct_answer_index: {
      type: Number,
      required: true
    },
    correct_answer_text: {
      type: String,
      required: true
    },
    is_correct: {
      type: Boolean,
      required: true
    },
    time_spent_seconds: {
      type: Number,
      default: 0
    },
    // ✅ NEW: Additional tracking fields
    option_labels: {
      type: [String],
      default: ['A', 'B', 'C', 'D'] // Labels for options
    },
    all_options: [{
      index: Number,
      label: String, // A, B, C, D
      text: String   // Option text
    }]
  }],
  // ✅ NEW: Quiz performance summary
  performance_summary: {
    questions_by_category: [{
      category: String,
      correct: Number,
      total: Number,
      percentage: Number
    }],
    most_difficult_questions: [{
      question_id: Number,
      question_text: String,
      user_answer: String,
      correct_answer: String
    }],
    time_analysis: {
      fastest_question: Number,
      slowest_question: Number,
      average_time_per_question: Number
    }
  },
  start_time: {
    type: Date,
    default: Date.now
  },
  completion_time: Date,
  ip_address: String,
  user_agent: String,
  device_info: String
}, {
  timestamps: true
});

module.exports = mongoose.model('QuizSession', quizSessionSchema);
