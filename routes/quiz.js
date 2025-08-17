// backend\routes\quiz.js
const express = require('express');
const router = express.Router();
const QuizSession = require('../models/QuizSession');

// ✅ FIXED: Save/Update Quiz Session with Upsert (POST /api/quiz/session)
router.post('/session', async (req, res) => {
  try {
    console.log('📝 Received quiz session request:', {
      session_id: req.body.session_id,
      quiz_completed: req.body.quiz_completed,
      questions_answered: req.body.questions_answered
    })

    const {
      session_id,
      total_questions,
      questions_answered,
      final_score,
      answers,
      time_taken,
      quiz_completed
    } = req.body;

    // ✅ Validate required fields
    if (!session_id || session_id.trim() === '') {
      return res.status(400).json({ 
        error: 'Session ID is required',
        received: session_id 
      });
    }

    const accuracy_percentage = Math.round((final_score / total_questions) * 100);

    // ✅ SOLUTION: Use findOneAndUpdate with upsert instead of create
    const sessionData = {
      session_id: session_id.trim(),
      total_questions,
      questions_answered,
      final_score,
      accuracy_percentage,
      time_taken: time_taken || 0,
      quiz_completed: quiz_completed || false,
      answers: answers || [],
      completion_time: quiz_completed ? new Date() : null,
      ip_address: req.ip,
      user_agent: req.get('User-Agent'),
      device_info: req.get('User-Agent')
    };

    // ✅ Use upsert: either update existing or create new
    const updatedSession = await QuizSession.findOneAndUpdate(
      { session_id: session_id.trim() }, // Find by session_id
      { 
        $set: sessionData, // Update these fields
        $setOnInsert: { start_time: new Date() } // Only set start_time if creating new
      },
      { 
        upsert: true, // Create if doesn't exist
        new: true,    // Return updated document
        runValidators: true // Run schema validations
      }
    );

    console.log('✅ Quiz session upserted successfully:', {
      session_id: updatedSession.session_id,
      is_new: !updatedSession.start_time || updatedSession.start_time.getTime() === updatedSession.updatedAt.getTime(),
      completed: updatedSession.quiz_completed
    });

    res.json({
      message: quiz_completed ? 'Quiz session completed successfully!' : 'Quiz progress saved!',
      session: updatedSession,
      action: 'upserted' // Could be 'created' or 'updated'
    });

  } catch (error) {
    console.error('❌ Quiz session upsert error:', error);
    
    // ✅ Handle any remaining duplicate key errors gracefully
    if (error.code === 11000) {
      return res.status(409).json({ 
        error: 'Session conflict detected. Please refresh and try again.',
        code: 'DUPLICATE_SESSION'
      });
    }
    
    res.status(500).json({ error: 'Failed to save quiz session' });
  }
});

// Get Quiz Analytics (unchanged)
router.get('/analytics', async (req, res) => {
  try {
    const totalSessions = await QuizSession.countDocuments();
    const completedSessions = await QuizSession.countDocuments({ quiz_completed: true });
    const averageScore = await QuizSession.aggregate([
      { $group: { _id: null, avgScore: { $avg: '$final_score' } } }
    ]);

    const scoreDistribution = await QuizSession.aggregate([
      {
        $group: {
          _id: {
            $cond: [
              { $eq: ['$accuracy_percentage', 100] }, 'Perfect (100%)',
              { $cond: [
                { $gte: ['$accuracy_percentage', 80] }, 'Excellent (80-99%)',
                { $cond: [
                  { $gte: ['$accuracy_percentage', 60] }, 'Good (60-79%)',
                  { $cond: [
                    { $gte: ['$accuracy_percentage', 40] }, 'Fair (40-59%)',
                    'Needs Improvement (<40%)'
                  ]}
                ]}
              ]}
            ]
          },
          count: { $sum: 1 }
        }
      }
    ]);

    const recentSessions = await QuizSession.find()
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      overview: {
        total_sessions: totalSessions,
        completed_sessions: completedSessions,
        completion_rate: totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0,
        average_score: averageScore[0]?.avgScore || 0
      },
      score_distribution: scoreDistribution,
      recent_sessions: recentSessions
    });
  } catch (error) {
    console.error('Quiz analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch quiz analytics' });
  }
});


// Get Detailed Quiz Analytics (GET /api/quiz/detailed-analytics)
router.get('/detailed-analytics', async (req, res) => {
    try {
      // Question-wise performance
      const questionPerformance = await QuizSession.aggregate([
        { $match: { quiz_completed: true } },
        { $unwind: '$answers' },
        {
          $group: {
            _id: '$answers.question_id',
            question_text: { $first: '$answers.question_text' },
            total_attempts: { $sum: 1 },
            correct_answers: { 
              $sum: { $cond: ['$answers.is_correct', 1, 0] } 
            },
            wrong_answers: { 
              $sum: { $cond: ['$answers.is_correct', 0, 1] } 
            },
            average_time: { $avg: '$answers.time_spent_seconds' },
            common_wrong_answers: {
              $push: {
                $cond: [
                  '$answers.is_correct', 
                  null, 
                  {
                    selected: '$answers.selected_answer_text',
                    index: '$answers.selected_answer_index'
                  }
                ]
              }
            }
          }
        },
        {
          $addFields: {
            success_rate: { 
              $multiply: [
                { $divide: ['$correct_answers', '$total_attempts'] }, 
                100
              ]
            },
            difficulty_level: {
              $cond: [
                { $gte: [{ $divide: ['$wrong_answers', '$total_attempts'] }, 0.6] },
                'Hard',
                { $cond: [
                  { $gte: [{ $divide: ['$wrong_answers', '$total_attempts'] }, 0.3] },
                  'Medium',
                  'Easy'
                ]}
              ]
            }
          }
        },
        { $sort: { success_rate: 1 } }
      ]);
  
      // Option-wise analysis
      const optionAnalysis = await QuizSession.aggregate([
        { $match: { quiz_completed: true } },
        { $unwind: '$answers' },
        {
          $group: {
            _id: {
              question_id: '$answers.question_id',
              selected_index: '$answers.selected_answer_index'
            },
            question_text: { $first: '$answers.question_text' },
            selected_text: { $first: '$answers.selected_answer_text' },
            count: { $sum: 1 },
            is_correct_option: { $first: '$answers.is_correct' }
          }
        },
        { $sort: { '_id.question_id': 1, '_id.selected_index': 1 } }
      ]);
  
      res.json({
        question_performance: questionPerformance,
        option_analysis: optionAnalysis,
        summary: {
          most_difficult_questions: questionPerformance.slice(0, 3),
          easiest_questions: questionPerformance.slice(-3),
          overall_stats: {
            total_questions: questionPerformance.length,
            avg_success_rate: questionPerformance.reduce((sum, q) => sum + q.success_rate, 0) / questionPerformance.length
          }
        }
      });
  
    } catch (error) {
      console.error('Detailed analytics error:', error);
      res.status(500).json({ error: 'Failed to fetch detailed analytics' });
    }
  });
  

module.exports = router;
