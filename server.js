const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
require('dotenv').config();

const app = express();

// --- FIX: Set the trust proxy setting correctly ---
// This tells Express to trust the first proxy in front of it (like Render's or Vercel's).
app.set('trust proxy', 1);

// --- FIX: Simplified and corrected CORS Configuration ---
const corsOptions = {
  origin: [
    'http://localhost:3000',      // Development frontend
    'https://happybdaynilakhi.vercel.app', // Production frontend
  ],
  credentials: true,
  optionsSuccessStatus: 200,
};
app.use(cors(corsOptions));


// Cloudinary Configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

// Multer Configuration
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('audio/')) {
      cb(null, true);
    } else {
      cb(new Error('Only images and audio files are allowed!'), false);
    }
  }
});

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI, {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
}).then(() => {
  console.log('✅ MongoDB Connected Successfully');
}).catch((err) => {
  console.error('❌ MongoDB Connection Error:', err);
  process.exit(1);
});

// Middleware
app.use(helmet());
app.use(compression());

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// WISH SCHEMA & MODEL
const wishSchema = new mongoose.Schema({
  wish_text: { type: String, required: true, maxLength: 500 },
  category: {
    type: String,
    required: true,
    enum: ['Love & Romance', 'Dreams & Goals', 'Family & Home', 'Travel & Adventure', 'Career & Success', 'World Peace']
  },
  user_info: { type: String, default: 'Nilakhi' },
  status: { type: String, enum: ['active', 'fulfilled', 'archived'], default: 'active' },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  tags: [String]
});

const Wish = mongoose.model('Wish', wishSchema);

// Export modules for other files to use
module.exports = { upload, cloudinary, Wish };

// WISH ROUTES
// POST - Submit new wish
app.post('/api/wishes', async (req, res) => {
  try {
    console.log('📝 Received wish submission:', req.body);
    const { wish, category, user_info } = req.body;
    
    if (!wish || !category) {
      return res.status(400).json({ success: false, message: 'Wish text and category are required' });
    }

    const newWish = new Wish({
      wish_text: wish,
      category,
      user_info: user_info || 'Nilakhi'
    });

    const savedWish = await newWish.save();
    console.log('✅ Wish saved successfully:', savedWish._id);
    res.status(201).json({ success: true, message: 'Wish submitted successfully! ⭐', wish: savedWish });
    
  } catch (error) {
    console.error('❌ Error saving wish:', error);
    res.status(500).json({ success: false, message: 'Failed to save wish. Please try again.' });
  }
});

// GET - Fetch all wishes (for admin)
app.get('/api/wishes', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const { category, search, status } = req.query;

    let query = {};
    if (category && category !== 'all') query.category = category;
    if (status && status !== 'all') query.status = status;
    if (search) query.wish_text = { $regex: search, $options: 'i' };

    const wishes = await Wish.find(query)
      .sort({ created_at: -1 })
      .limit(limit)
      .skip((page - 1) * limit);

    const total = await Wish.countDocuments(query);

    const stats = {
      total: await Wish.countDocuments(),
      active: await Wish.countDocuments({ status: 'active' }),
      fulfilled: await Wish.countDocuments({ status: 'fulfilled' }),
      archived: await Wish.countDocuments({ status: 'archived' })
    };

    res.json({
      success: true,
      wishes,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      stats
    });
  } catch (error) {
    console.error('❌ Error fetching wishes:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch wishes' });
  }
});

// PATCH - Update wish status
app.patch('/api/wishes/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const wish = await Wish.findByIdAndUpdate(
      req.params.id,
      { status, updated_at: new Date() },
      { new: true }
    );

    if (!wish) {
      return res.status(404).json({ success: false, message: 'Wish not found' });
    }

    res.json({ success: true, message: 'Wish status updated', wish });
  } catch (error) {
    console.error('❌ Error updating wish:', error);
    res.status(500).json({ success: false, message: 'Failed to update wish' });
  }
});

// DELETE - Delete wish
app.delete('/api/wishes/:id', async (req, res) => {
  try {
    const wish = await Wish.findByIdAndDelete(req.params.id);
    
    if (!wish) {
      return res.status(404).json({ success: false, message: 'Wish not found' });
    }

    res.json({ success: true, message: 'Wish deleted successfully' });
  } catch (error) {
    console.error('❌ Error deleting wish:', error);
    res.status(500).json({ success: false, message: 'Failed to delete wish' });
  }
});

// IMPORT & USE OTHER ROUTE FILES
app.use('/api/admin', require('./routes/admin'));
app.use('/api/photos', require('./routes/photos'));
app.use('/api/voices', require('./routes/voices'));
app.use('/api/games', require('./routes/games'));
app.use('/api/quiz', require('./routes/quiz'));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
  });
});

// Root route
app.get('/', (req, res) => {
  res.json({
    message: '💕 Love Album Backend API Running',
    status: 'Active',
  });
});

// Global error handling middleware
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large! Maximum size is 10MB.' });
    }
  }
  
  if (error.name === 'ValidationError') {
    return res.status(400).json({ error: 'Validation Error', details: error.message });
  }
  
  console.error('❌ Server Error:', error);
  res.status(500).json({ 
    error: 'Something went wrong!',
    ...(process.env.NODE_ENV === 'development' && { details: error.message })
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    error: 'Route not found',
    path: req.originalUrl,
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Love Album Backend Server running on port ${PORT}`);
  console.log(`🔗 Health Check: http://localhost:${PORT}/api/health`);
});