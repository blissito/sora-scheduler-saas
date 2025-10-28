import express from 'express';
import { authenticate } from '../middleware/auth.js';
import ScheduledVideo from '../models/ScheduledVideo.js';
import VideoGeneration from '../models/VideoGeneration.js';
import Credit from '../models/Credit.js';
import { calculateCredits } from '../config/ai-models.js';
import { getAgenda } from '../config/agenda.js';

const router = express.Router();

// Get all scheduled videos
router.get('/scheduled', authenticate, async (req, res, next) => {
  try {
    const scheduled = await ScheduledVideo.find({ userId: req.userId })
      .populate('channelId', 'channelName category')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: { scheduled }
    });
  } catch (error) {
    next(error);
  }
});

// Generate video (immediate or scheduled)
router.post('/generate', authenticate, async (req, res, next) => {
  try {
    const {
      prompt,
      model = 'sora2',
      duration = 10,
      aspectRatio = '1080x1920', // default to vertical
      scheduleFor = null, // null = generate now, date string = schedule for later
      publishToYoutube = false,
      channelId = null,
      metadata = {}
    } = req.body;

    // Validate prompt
    if (!prompt || prompt.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: { message: 'Prompt is required' }
      });
    }

    if (prompt.length > 1000) {
      return res.status(400).json({
        success: false,
        error: { message: 'Prompt must be less than 1000 characters' }
      });
    }

    // Validate duration and calculate credits
    const requiredCredits = calculateCredits(model, duration);
    if (!requiredCredits) {
      return res.status(400).json({
        success: false,
        error: { message: `Invalid duration ${duration}s for model ${model}` }
      });
    }

    // Check user has enough credits
    const creditDoc = await Credit.findOne({ userId: req.userId });
    if (!creditDoc || creditDoc.balance < requiredCredits) {
      return res.status(400).json({
        success: false,
        error: {
          message: `Insufficient credits. Need ${requiredCredits}, have ${creditDoc?.balance || 0}`
        }
      });
    }

    // Validate YouTube publishing requirements
    if (publishToYoutube && !channelId) {
      return res.status(400).json({
        success: false,
        error: { message: 'Channel ID required for YouTube publishing' }
      });
    }

    // Create scheduled video entry
    const scheduledVideo = await ScheduledVideo.create({
      userId: req.userId,
      prompt,
      model,
      duration,
      aspectRatio,
      creditsRequired: requiredCredits,
      channelId: publishToYoutube ? channelId : null,
      scheduleType: scheduleFor ? 'once' : 'immediate',
      scheduleValue: scheduleFor || new Date(),
      status: scheduleFor ? 'scheduled' : 'pending',
      youtubeMetadata: publishToYoutube ? {
        title: metadata.title || prompt.substring(0, 100),
        description: metadata.description || '',
        tags: metadata.tags || [],
        privacyStatus: metadata.privacyStatus || 'private'
      } : null
    });

    // Use Agenda.js for ALL video generation (immediate and scheduled)
    // This ensures jobs are persisted and can survive server restarts
    const agenda = getAgenda();

    if (!scheduleFor) {
      // Immediate generation - run now via Agenda.js
      await agenda.now('generate_video', {
        scheduledVideoId: scheduledVideo._id.toString()
      });
      console.log(`🎬 Queued immediate video generation in Agenda.js: ${scheduledVideo._id}`);
    } else {
      // Scheduled generation - run at specified time
      await agenda.schedule(scheduleFor, 'generate_video', {
        scheduledVideoId: scheduledVideo._id.toString()
      });
      console.log(`📅 Scheduled video generation for ${scheduledVideo._id} at ${scheduleFor}`);
    }

    res.json({
      success: true,
      data: {
        scheduledVideo,
        creditsRequired: requiredCredits,
        message: scheduleFor ? 'Video scheduled successfully' : 'Video generation started'
      }
    });
  } catch (error) {
    next(error);
  }
});

// Create scheduled video (legacy endpoint, redirects to /generate)
router.post('/scheduled', authenticate, async (req, res, next) => {
  try {
    // Redirect to new endpoint
    req.body.scheduleFor = req.body.scheduleValue || new Date(Date.now() + 60000);
    return router.handle(
      Object.assign(req, { url: '/generate', method: 'POST' }),
      res,
      next
    );
  } catch (error) {
    next(error);
  }
});

// Get video library (generated videos)
router.get('/library', authenticate, async (req, res, next) => {
  try {
    const { page = 1, limit = 20, channel, status } = req.query;

    const query = { userId: req.userId };
    if (channel) query['scheduledVideoId'] = channel;
    if (status) query.status = status;

    const videos = await VideoGeneration.find(query)
      .populate({
        path: 'scheduledVideoId',
        populate: { path: 'channelId', select: 'channelName category' }
      })
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await VideoGeneration.countDocuments(query);

    // Generate public URLs for all videos (bucket is public)
    const { s3Service } = await import('../services/s3.service.js');
    const videosWithPublicUrls = videos.map((video) => {
      const videoObj = video.toObject();

      // Generate public URL if video has an s3Key and is completed
      if (video.s3Key && video.status === 'completed') {
        try {
          // Generate public URL (no expiration)
          videoObj.videoUrl = s3Service.getPublicUrl(video.s3Key);

          // Generate thumbnail URL if exists
          if (video.s3ThumbnailKey) {
            videoObj.thumbnailUrl = s3Service.getPublicUrl(video.s3ThumbnailKey);
          }
        } catch (error) {
          console.error(`Failed to generate URL for video ${video._id}:`, error);
          // Keep original URL if regeneration fails
        }
      }

      return videoObj;
    });

    res.json({
      success: true,
      data: {
        videos: videosWithPublicUrls,
        pagination: {
          total,
          page: parseInt(page),
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

// Get single video
router.get('/:videoId', authenticate, async (req, res, next) => {
  try {
    const video = await VideoGeneration.findOne({
      _id: req.params.videoId,
      userId: req.userId
    }).populate({
      path: 'scheduledVideoId',
      populate: { path: 'channelId', select: 'channelName category' }
    });

    if (!video) {
      return res.status(404).json({ success: false, error: 'Video not found' });
    }

    // Generate public URL if video is completed
    const videoObj = video.toObject();
    if (video.s3Key && video.status === 'completed') {
      try {
        const { s3Service } = await import('../services/s3.service.js');
        videoObj.videoUrl = s3Service.getPublicUrl(video.s3Key);

        if (video.s3ThumbnailKey) {
          videoObj.thumbnailUrl = s3Service.getPublicUrl(video.s3ThumbnailKey);
        }
      } catch (error) {
        console.error(`Failed to generate URL for video ${video._id}:`, error);
      }
    }

    res.json({ success: true, data: { video: videoObj } });
  } catch (error) {
    next(error);
  }
});

// Delete video
router.delete('/:videoId', authenticate, async (req, res, next) => {
  try {
    // TODO: Implement video deletion (remove from S3 + DB, update storage quota)
    res.json({ success: true, message: 'Video deletion coming soon' });
  } catch (error) {
    next(error);
  }
});

export default router;
