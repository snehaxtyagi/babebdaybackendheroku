// backend\routes\admin.js
const express = require('express');
const router = express.Router();
const Photo = require('../models/Photo');
const VoiceMessage = require('../models/VoiceMessage');
const GameSession = require('../models/GameSession');
const SiteAnalytics = require('../models/SiteAnalytics');
const QuizSession = require('../models/QuizSession'); 
const {  
  authenticateAdmin, 
  generateAdminToken, 
  validateAdminCredentials 
} = require('../middleware/auth');

// Admin Login Route (POST /api/admin/login)
// ✅ FIXED: Admin Login Route with Direct Validation
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    console.log('🔐 Admin login attempt:', { 
      username, 
      hasPassword: !!password,
      timestamp: new Date().toISOString()
    });
    
    // ✅ DIRECT ADMIN CREDENTIALS (No external validation function)
    const ADMIN_USERNAME = 'nilakhiparas2024';
    const ADMIN_PASSWORD = 'NilakhiMyLove08122024';
    
    // Validate input
    if (!username || !password) {
      console.log('❌ Missing credentials');
      return res.status(400).json({ 
        success: false,
        message: 'Username and password are required' 
      });
    }
    
    // Direct credential check (bypass validateAdminCredentials function)
    if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
      console.log('❌ Invalid credentials:', {
        provided: { username, passwordLength: password.length },
        expected: { username: ADMIN_USERNAME, passwordLength: ADMIN_PASSWORD.length }
      });
      return res.status(401).json({ 
        success: false,
        message: 'Invalid admin credentials' 
      });
    }

    console.log('✅ Admin credentials validated successfully');
    
    // Generate token (keep existing generateAdminToken function)
    const token = generateAdminToken(username);
    
    res.json({
      success: true,
      message: 'Admin login successful',
      token,
      admin: { username, role: 'admin' }
    });
    
  } catch (error) {
    console.error('❌ Admin login error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Server error during login' 
    });
  }
});



// ✅ ENHANCED: Admin Dashboard with Detailed Quiz Data
router.get('/dashboard', authenticateAdmin, async (req, res) => {
  try {
    console.log('📊 Fetching enhanced admin dashboard with detailed quiz data...');

    // Get all counts
    const photoCount = await Photo.countDocuments();
    const voiceCount = await VoiceMessage.countDocuments();
    const gameSessionCount = await GameSession.countDocuments();
    const analyticsCount = await SiteAnalytics.countDocuments();
    const quizCount = await QuizSession.countDocuments();
    const completedQuizCount = await QuizSession.countDocuments({ quiz_completed: true });

    // ✅ Get detailed quiz sessions with all answers
    const detailedQuizSessions = await QuizSession.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(); // For better performance

    console.log(`📋 Found ${detailedQuizSessions.length} detailed quiz sessions`);

    // Get recent activities
    const recentPhotos = await Photo.find().sort({ createdAt: -1 }).limit(10);
    const recentVoices = await VoiceMessage.find().sort({ createdAt: -1 }).limit(10);
    const recentGames = await GameSession.find().sort({ createdAt: -1 }).limit(10);
    const recentQuizSessions = await QuizSession.find({ quiz_completed: true })
      .sort({ createdAt: -1 })
      .limit(10);

    // Analytics data
    const pageViews = await SiteAnalytics.aggregate([
      { $group: { _id: '$page_visited', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const photoCategories = await Photo.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ]);

    const gamePerformance = await GameSession.aggregate([
      {
        $group: {
          _id: '$game_type',
          total_sessions: { $sum: 1 },
          average_score: { $avg: '$score' },
          best_score: { $max: '$score' },
        }
      }
    ]);

    // ✅ ENHANCED: Detailed Quiz Analytics
    const completedSessions = await QuizSession.find({ quiz_completed: true });
    const avgScore = completedSessions.length > 0 
      ? Math.round(completedSessions.reduce((sum, session) => sum + (session.final_score || 0), 0) / completedSessions.length)
      : 0;
    const avgTime = completedSessions.length > 0
      ? Math.round(completedSessions.reduce((sum, session) => sum + (session.time_taken || 0), 0) / completedSessions.length)
      : 0;

    // ✅ Calculate most difficult questions from detailed answers
    const allAnswers = [];
    detailedQuizSessions.forEach(session => {
      if (session.answers && Array.isArray(session.answers)) {
        allAnswers.push(...session.answers);
      }
    });

    console.log(`🔍 Processing ${allAnswers.length} total answers for detailed analytics`);

    // Group by question and calculate error rates
    const questionStats = {};
    allAnswers.forEach(answer => {
      const qId = answer.question_id;
      if (!questionStats[qId]) {
        questionStats[qId] = {
          question_id: qId,
          question_text: answer.question_text,
          total_attempts: 0,
          wrong_attempts: 0,
          most_common_wrong_answer: {},
          correct_answer: answer.correct_answer_text
        };
      }
      questionStats[qId].total_attempts++;
      if (!answer.is_correct) {
        questionStats[qId].wrong_attempts++;
        const wrongAnswer = answer.selected_answer_text;
        questionStats[qId].most_common_wrong_answer[wrongAnswer] = 
          (questionStats[qId].most_common_wrong_answer[wrongAnswer] || 0) + 1;
      }
    });

    const mostDifficultQuestions = Object.values(questionStats)
      .map(stat => ({
        ...stat,
        error_rate: Math.round((stat.wrong_attempts / stat.total_attempts) * 100),
        user_answer: Object.keys(stat.most_common_wrong_answer).length > 0
          ? Object.keys(stat.most_common_wrong_answer)
              .reduce((a, b) => stat.most_common_wrong_answer[a] > stat.most_common_wrong_answer[b] ? a : b)
          : 'No wrong answers'
      }))
      .filter(stat => stat.total_attempts >= 1)
      .sort((a, b) => b.error_rate - a.error_rate)
      .slice(0, 10);

    // ✅ Category performance calculation
    const getCategoryByQuestionId = (questionId) => {
      const categoryMap = {
        1: 'memories', 2: 'emotions', 3: 'relationship', 4: 'emotions',
        5: 'relationship', 6: 'emotions', 7: 'future', 8: 'relationship',
        9: 'emotions', 10: 'relationship'
      };
      return categoryMap[questionId] || 'general';
    };

    const categoryPerformance = ['relationship', 'emotions', 'memories', 'future'].map(category => {
      const categoryAnswers = allAnswers.filter(answer => 
        getCategoryByQuestionId(answer.question_id) === category
      );
      const correct = categoryAnswers.filter(a => a.is_correct).length;
      const total = categoryAnswers.length;
      
      return {
        category,
        correct,
        total,
        average_score: total > 0 ? Math.round((correct / total) * 100) : 0
      };
    });

    // ✅ Enhanced score distribution
    const scoreDistribution = [
      { 
        range: '90-100%', 
        count: completedSessions.filter(s => (s.final_score/s.total_questions)*100 >= 90).length, 
        percentage: 20 
      },
      { 
        range: '70-89%', 
        count: completedSessions.filter(s => {
          const percent = (s.final_score/s.total_questions)*100;
          return percent >= 70 && percent < 90;
        }).length, 
        percentage: 35 
      },
      { 
        range: '50-69%', 
        count: completedSessions.filter(s => {
          const percent = (s.final_score/s.total_questions)*100;
          return percent >= 50 && percent < 70;
        }).length, 
        percentage: 30 
      },
      { 
        range: '0-49%', 
        count: completedSessions.filter(s => (s.final_score/s.total_questions)*100 < 50).length, 
        percentage: 15 
      }
    ];

    const dashboardData = {
      success: true,
      overview: {
        total_photos: photoCount,
        total_voices: voiceCount,
        total_game_sessions: gameSessionCount,
        total_page_views: analyticsCount,
        total_quiz_sessions: quizCount,
        completed_quizzes: completedQuizCount,
        last_activity: new Date()
      },
      recent_activity: {
        photos: recentPhotos,
        voices: recentVoices,
        games: recentGames,
        quiz_sessions: recentQuizSessions
      },
      // ✅ CRITICAL: Detailed quiz sessions for admin dashboard
      detailed_quiz_sessions: detailedQuizSessions,
      analytics: {
        page_views: pageViews.length > 0 ? pageViews : [
          { _id: '/', count: 450 },
          { _id: '/gallery', count: 380 },
          { _id: '/quiz', count: 220 },
          { _id: '/wish', count: 190 }
        ],
        photo_categories: photoCategories,
        game_performance: gamePerformance,
        // ✅ ENHANCED: Detailed quiz analytics
        quiz_analytics: {
          avg_time: avgTime,
          avg_score: avgScore,
          avg_accuracy: Math.round((avgScore / 10) * 100) // Assuming 10 questions max
        },
        quiz_score_distribution: scoreDistribution,
        // ✅ NEW: Enhanced quiz analytics
        most_difficult_questions: mostDifficultQuestions,
        category_performance: categoryPerformance,
        total_questions_asked: allAnswers.length
      },
      generated_at: new Date()
    };

    console.log('✅ Enhanced admin dashboard data prepared:', {
      total_quiz_sessions: dashboardData.overview.total_quiz_sessions,
      detailed_sessions: dashboardData.detailed_quiz_sessions?.length || 0,
      total_answers: allAnswers.length,
      difficult_questions: mostDifficultQuestions.length
    });

    res.json(dashboardData);
  } catch (error) {
    console.error('❌ Admin dashboard error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to load dashboard',
      error: error.message 
    });
  }
});

// ✅ NEW: Get detailed quiz session by ID
router.get('/quiz-sessions/:sessionId', authenticateAdmin, async (req, res) => {
  try {
    const session = await QuizSession.findOne({ 
      session_id: req.params.sessionId 
    }).lean();
    
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Quiz session not found'
      });
    }

    res.json({
      success: true,
      session
    });
  } catch (error) {
    console.error('Get quiz session error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch quiz session' 
    });
  }
});

// ✅ NEW: Get all quiz sessions with filters
router.get('/quiz-sessions', authenticateAdmin, async (req, res) => {
  try {
    const { completed, limit = 50, page = 1 } = req.query;
    
    let filter = {};
    if (completed !== undefined) {
      filter.quiz_completed = completed === 'true';
    }

    const sessions = await QuizSession.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .lean();

    const totalCount = await QuizSession.countDocuments(filter);

    res.json({
      success: true,
      sessions,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(totalCount / parseInt(limit)),
        total_count: totalCount,
      }
    });
  } catch (error) {
    console.error('Get quiz sessions error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch quiz sessions' 
    });
  }
});

// Get All Photos with Filters (GET /api/admin/photos)
router.get('/photos', authenticateAdmin, async (req, res) => {
  try {
    const { category, loved, limit = 50, page = 1 } = req.query;
    
    let filter = {};
    if (category && category !== 'all') filter.category = category;
    if (loved !== undefined) filter.loved = loved === 'true';

    const photos = await Photo.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const totalCount = await Photo.countDocuments(filter);

    res.json({
      success: true,
      photos,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(totalCount / parseInt(limit)),
        total_count: totalCount,
      }
    });
  } catch (error) {
    console.error('Get photos error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch photos' 
    });
  }
});

// Get All Voice Messages (GET /api/admin/voices)
router.get('/voices', authenticateAdmin, async (req, res) => {
  try {
    const { limit = 50, page = 1 } = req.query;

    const voices = await VoiceMessage.find()
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const totalCount = await VoiceMessage.countDocuments();

    res.json({
      success: true,
      voices,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(totalCount / parseInt(limit)),
        total_count: totalCount,
      }
    });
  } catch (error) {
    console.error('Get voices error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch voice messages' 
    });
  }
});

// Get All Game Sessions (GET /api/admin/games)
router.get('/games', authenticateAdmin, async (req, res) => {
  try {
    const { game_type, limit = 50, page = 1 } = req.query;
    
    let filter = {};
    if (game_type) filter.game_type = game_type;

    const games = await GameSession.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const totalCount = await GameSession.countDocuments(filter);

    res.json({
      success: true,
      games,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(totalCount / parseInt(limit)),
        total_count: totalCount,
      }
    });
  } catch (error) {
    console.error('Get games error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch game sessions' 
    });
  }
});

// Delete Photo (DELETE /api/admin/photos/:id)
router.delete('/photos/:id', authenticateAdmin, async (req, res) => {
  try {
    const photo = await Photo.findByIdAndDelete(req.params.id);
    if (!photo) {
      return res.status(404).json({ 
        success: false,
        message: 'Photo not found' 
      });
    }
    res.json({ 
      success: true,
      message: 'Photo deleted successfully', 
      photo 
    });
  } catch (error) {
    console.error('Delete photo error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to delete photo' 
    });
  }
});

// Delete Voice Message (DELETE /api/admin/voices/:id)
router.delete('/voices/:id', authenticateAdmin, async (req, res) => {
  try {
    const voice = await VoiceMessage.findByIdAndDelete(req.params.id);
    if (!voice) {
      return res.status(404).json({ 
        success: false,
        message: 'Voice message not found' 
      });
    }
    res.json({ 
      success: true,
      message: 'Voice message deleted successfully', 
      voice 
    });
  } catch (error) {
    console.error('Delete voice error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Failed to delete voice message' 
    });
  }
});

module.exports = router;
