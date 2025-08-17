const express = require('express');
const router = express.Router();
const GameSession = require('../models/GameSession');

// Save Game Session (POST /api/games/session)
router.post('/session', async (req, res) => {
  try {
    const {
      game_type,
      score,
      total_questions,
      answers,
      completion_time
    } = req.body;

    const gameSession = new GameSession({
      game_type,
      score,
      total_questions,
      answers,
      completion_time,
      ip_address: req.ip,
      user_agent: req.get('User-Agent')
    });

    await gameSession.save();

    res.status(201).json({
      message: 'Game session saved successfully!',
      gameSession
    });
  } catch (error) {
    console.error('Game session save error:', error);
    res.status(500).json({ error: 'Failed to save game session' });
  }
});

// Get Game Stats (GET /api/games/stats)
router.get('/stats', async (req, res) => {
  try {
    const stats = await GameSession.aggregate([
      {
        $group: {
          _id: '$game_type',
          total_sessions: { $sum: 1 },
          average_score: { $avg: '$score' },
          best_score: { $max: '$score' },
          total_time_played: { $sum: '$completion_time' }
        }
      }
    ]);

    res.json({ stats });
  } catch (error) {
    console.error('Game stats error:', error);
    res.status(500).json({ error: 'Failed to fetch game stats' });
  }
});

module.exports = router;
