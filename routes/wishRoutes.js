const express = require('express');
const router = express.Router();
const Wish = require('../models/Wish');

// Submit new wish
router.post('/wishes', async (req, res) => {
  try {
    const { wish, category, user_info } = req.body;
    
    const newWish = new Wish({
      wish_text: wish,
      category,
      user_info: user_info || 'Anonymous',
      created_at: new Date(),
      status: 'active'
    });

    const savedWish = await newWish.save();
    res.status(201).json({
      success: true,
      message: 'Wish submitted successfully',
      wish: savedWish
    });
  } catch (error) {
    console.error('Error saving wish:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save wish'
    });
  }
});

// Get all wishes (Admin only)
router.get('/wishes', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const category = req.query.category;
    const search = req.query.search;

    let query = {};
    if (category && category !== 'all') {
      query.category = category;
    }
    if (search) {
      query.wish_text = { $regex: search, $options: 'i' };
    }

    const wishes = await Wish.find(query)
      .sort({ created_at: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Wish.countDocuments(query);

    res.json({
      success: true,
      wishes,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page
    });
  } catch (error) {
    console.error('Error fetching wishes:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch wishes'
    });
  }
});

// Update wish status
router.patch('/wishes/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const wish = await Wish.findByIdAndUpdate(
      req.params.id,
      { status, updated_at: new Date() },
      { new: true }
    );

    if (!wish) {
      return res.status(404).json({
        success: false,
        message: 'Wish not found'
      });
    }

    res.json({
      success: true,
      message: 'Wish status updated',
      wish
    });
  } catch (error) {
    console.error('Error updating wish:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update wish'
    });
  }
});

// Delete wish
router.delete('/wishes/:id', async (req, res) => {
  try {
    const wish = await Wish.findByIdAndDelete(req.params.id);
    
    if (!wish) {
      return res.status(404).json({
        success: false,
        message: 'Wish not found'
      });
    }

    res.json({
      success: true,
      message: 'Wish deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting wish:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete wish'
    });
  }
});

module.exports = router;
