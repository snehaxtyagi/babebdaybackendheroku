const express = require('express');
const router = express.Router();
const VoiceMessage = require('../models/VoiceMessage');
const { upload, cloudinary } = require('../server');

// Upload Voice Message (POST /api/voices/upload)
router.post('/upload', upload.single('voice'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No voice message uploaded' });
    }

    const { title = 'Voice Message', duration } = req.body;

    // Upload to Cloudinary
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          resource_type: 'video', // Cloudinary treats audio as video
          folder: 'love_album_voices'
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      ).end(req.file.buffer);
    });

    // Save to database
    const voiceMessage = new VoiceMessage({
      url: result.secure_url,
      cloudinary_id: result.public_id,
      title,
      duration_seconds: parseInt(duration) || result.duration,
      file_size: result.bytes,
      ip_address: req.ip,
      user_agent: req.get('User-Agent')
    });

    await voiceMessage.save();

    res.status(201).json({
      message: 'Voice message uploaded successfully!',
      voiceMessage
    });
  } catch (error) {
    console.error('Voice upload error:', error);
    res.status(500).json({ error: 'Failed to upload voice message' });
  }
});

// Get Voice Messages (GET /api/voices)
router.get('/', async (req, res) => {
  try {
    const voices = await VoiceMessage.find()
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ voices });
  } catch (error) {
    console.error('Get voices error:', error);
    res.status(500).json({ error: 'Failed to fetch voice messages' });
  }
});

// Increment Play Count (POST /api/voices/:id/play)
router.post('/:id/play', async (req, res) => {
  try {
    const voice = await VoiceMessage.findByIdAndUpdate(
      req.params.id,
      { $inc: { play_count: 1 } },
      { new: true }
    );

    if (!voice) {
      return res.status(404).json({ error: 'Voice message not found' });
    }

    res.json({ message: 'Play count updated', voice });
  } catch (error) {
    console.error('Play count error:', error);
    res.status(500).json({ error: 'Failed to update play count' });
  }
});

module.exports = router;
