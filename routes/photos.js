const express = require('express');
const router = express.Router();
const Photo = require('../models/Photo');
const { upload, cloudinary } = require('../server');

// Upload Photo (POST /api/photos/upload)
router.post('/upload', upload.single('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No photo uploaded' });
    }

    const { category = 'memories', caption = '', loved = false } = req.body;

    // Upload to Cloudinary
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          resource_type: 'image',
          folder: 'love_album_photos',
          transformation: [
            { width: 1200, height: 1200, crop: 'limit' },
            { quality: 'auto' }
          ]
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      ).end(req.file.buffer);
    });

    // Save to database
    const photo = new Photo({
      url: result.secure_url,
      cloudinary_id: result.public_id,
      category,
      caption,
      loved: loved === 'true' || loved === true,
      file_size: result.bytes,
      dimensions: {
        width: result.width,
        height: result.height
      },
      ip_address: req.ip,
      user_agent: req.get('User-Agent')
    });

    await photo.save();

    res.status(201).json({
      message: 'Photo uploaded successfully!',
      photo
    });
  } catch (error) {
    console.error('Photo upload error:', error);
    res.status(500).json({ error: 'Failed to upload photo' });
  }
});

// Get Photos (GET /api/photos)
router.get('/', async (req, res) => {
  try {
    const { category = 'all', limit = 20 } = req.query;
    
    let filter = {};
    if (category !== 'all') filter.category = category;

    const photos = await Photo.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json({ photos });
  } catch (error) {
    console.error('Get photos error:', error);
    res.status(500).json({ error: 'Failed to fetch photos' });
  }
});

module.exports = router;
