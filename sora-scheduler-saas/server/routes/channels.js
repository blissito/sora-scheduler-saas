import express from 'express';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import YoutubeChannel from '../models/YoutubeChannel.js';
import { youtubeService } from '../services/youtube.service.js';

const router = express.Router();

// Get user's YouTube channels
router.get('/', authenticate, async (req, res, next) => {
  try {
    const channels = await YoutubeChannel.find({ userId: req.userId, isActive: true })
      .select('-accessToken -refreshToken');

    res.json({
      success: true,
      data: { channels }
    });
  } catch (error) {
    next(error);
  }
});

// Initiate OAuth flow
router.get('/oauth/authorize', authenticate, (req, res) => {
  try {
    // Generate OAuth URL with userId in state
    const authUrl = youtubeService.getAuthUrl(req.userId.toString());

    // Return the URL for client to redirect
    res.json({
      success: true,
      data: { authUrl }
    });
  } catch (error) {
    next(error);
  }
});

// OAuth callback handler
router.get('/oauth/callback', optionalAuth, async (req, res) => {
  try {
    const { code, state, error } = req.query;

    // Check for OAuth errors
    if (error) {
      console.error('OAuth error:', error);
      return res.redirect(`${process.env.CLIENT_URL}/channels?status=error&message=${encodeURIComponent(error)}`);
    }

    if (!code || !state) {
      return res.redirect(`${process.env.CLIENT_URL}/channels?status=error&message=missing_parameters`);
    }

    // state contains the userId
    const userId = state;

    // Exchange code for tokens and save channel
    const channel = await youtubeService.handleCallback(code, userId);

    console.log(`✅ YouTube channel connected: ${channel.channelName}`);

    // Redirect back to app with success
    res.redirect(`${process.env.CLIENT_URL}/channels?status=success&channel=${encodeURIComponent(channel.channelName)}`);
  } catch (error) {
    console.error('OAuth callback error:', error);
    res.redirect(`${process.env.CLIENT_URL}/channels?status=error&message=${encodeURIComponent(error.message)}`);
  }
});

// Update channel category
router.patch('/:channelId/category', authenticate, async (req, res, next) => {
  try {
    const { category } = req.body;

    const channel = await YoutubeChannel.findOneAndUpdate(
      { _id: req.params.channelId, userId: req.userId },
      { category },
      { new: true }
    ).select('-accessToken -refreshToken');

    if (!channel) {
      return res.status(404).json({ success: false, error: 'Channel not found' });
    }

    res.json({ success: true, data: { channel } });
  } catch (error) {
    next(error);
  }
});

// Get channel statistics
router.get('/:channelId/stats', authenticate, async (req, res, next) => {
  try {
    const stats = await youtubeService.getChannelStats(req.params.channelId);

    res.json({ success: true, data: { stats } });
  } catch (error) {
    next(error);
  }
});

// Disconnect channel
router.delete('/:channelId', authenticate, async (req, res, next) => {
  try {
    await YoutubeChannel.findOneAndUpdate(
      { _id: req.params.channelId, userId: req.userId },
      { isActive: false }
    );

    res.json({ success: true, message: 'Channel disconnected' });
  } catch (error) {
    next(error);
  }
});

export default router;
