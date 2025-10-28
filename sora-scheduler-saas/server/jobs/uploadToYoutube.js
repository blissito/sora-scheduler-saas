import VideoGeneration from '../models/VideoGeneration.js';
import ScheduledVideo from '../models/ScheduledVideo.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { youtubeService } from '../services/youtube.service.js';
import { s3Service } from '../services/s3.service.js';
import { emailService } from '../services/email.service.js';
import fs from 'fs';

export async function uploadToYoutubeJob(job) {
  const { videoGenerationId } = job.attrs.data;

  console.log(`📹 Starting YouTube upload for: ${videoGenerationId}`);

  let tempVideoPath;

  try {
    const videoGeneration = await VideoGeneration.findById(videoGenerationId)
      .populate({
        path: 'scheduledVideoId',
        populate: { path: 'channelId' }
      });

    if (!videoGeneration) {
      throw new Error('Video generation not found');
    }

    const scheduledVideo = videoGeneration.scheduledVideoId;

    if (!scheduledVideo) {
      throw new Error('Scheduled video not found');
    }

    const user = await User.findById(videoGeneration.userId);

    if (!user) {
      throw new Error('User not found');
    }

    // Update status
    videoGeneration.status = 'uploading_to_youtube';
    await videoGeneration.save();

    console.log(`⬇️ Downloading video from S3...`);

    // Download video from S3 to temp location
    tempVideoPath = `/tmp/${videoGenerationId}_upload.mp4`;
    await s3Service.downloadFile(videoGeneration.s3Key, tempVideoPath);

    console.log(`✅ Video downloaded: ${tempVideoPath}`);

    // Prepare YouTube metadata
    const youtubeMetadata = {
      title: scheduledVideo.youtubeMetadata?.title || scheduledVideo.prompt.substring(0, 100),
      description: scheduledVideo.youtubeMetadata?.description || `Generated with AI: ${scheduledVideo.prompt}`,
      tags: scheduledVideo.youtubeMetadata?.tags || ['ai', 'sora', 'generated'],
      privacyStatus: scheduledVideo.youtubeMetadata?.privacyStatus || 'public',
    };

    console.log(`📤 Uploading to YouTube...`);

    // Upload to YouTube
    const uploadResult = await youtubeService.uploadVideo(
      scheduledVideo.channelId._id,
      tempVideoPath,
      youtubeMetadata
    );

    // Update video generation with YouTube info
    videoGeneration.youtubeVideoId = uploadResult.videoId;
    videoGeneration.youtubeUrl = uploadResult.youtubeUrl;
    videoGeneration.status = 'completed';
    videoGeneration.completedAt = new Date();
    videoGeneration.publishedAt = new Date(uploadResult.publishedAt);
    await videoGeneration.save();

    console.log(`✅ Video published: ${uploadResult.youtubeUrl}`);

    // Clean up temp file
    if (fs.existsSync(tempVideoPath)) {
      fs.unlinkSync(tempVideoPath);
    }

    // Create success notification
    await Notification.create({
      userId: videoGeneration.userId,
      type: 'video_published',
      title: 'Video Published Successfully',
      message: `Your video "${youtubeMetadata.title}" has been published to ${scheduledVideo.channelId.channelName}!`,
      videoId: videoGeneration._id,
      metadata: {
        youtubeUrl: uploadResult.youtubeUrl,
        channelName: scheduledVideo.channelId.channelName
      }
    });

    // Send email notification
    await emailService.sendVideoPublishedEmail(user.email, {
      title: youtubeMetadata.title,
      youtubeUrl: uploadResult.youtubeUrl,
      channelName: scheduledVideo.channelId.channelName
    });

    console.log(`✅ Notifications sent`);

    return videoGeneration;

  } catch (error) {
    console.error('❌ Error in uploadToYoutubeJob:', error);

    // Update status
    const videoGeneration = await VideoGeneration.findById(videoGenerationId);
    if (videoGeneration) {
      videoGeneration.status = 'failed';
      videoGeneration.errorMessage = `YouTube upload failed: ${error.message}`;
      await videoGeneration.save();

      const user = await User.findById(videoGeneration.userId);

      // Create error notification
      await Notification.create({
        userId: videoGeneration.userId,
        type: 'generation_failed',
        title: 'YouTube Upload Failed',
        message: `Failed to upload video to YouTube: ${error.message}`,
        videoId: videoGeneration._id
      });

      // Send email
      if (user) {
        const scheduledVideo = await ScheduledVideo.findById(videoGeneration.scheduledVideoId);
        await emailService.sendVideoFailedEmail(user.email, {
          prompt: scheduledVideo?.prompt || 'Unknown',
          errorMessage: `YouTube upload error: ${error.message}`
        });
      }
    }

    // Clean up temp file
    if (tempVideoPath && fs.existsSync(tempVideoPath)) {
      fs.unlinkSync(tempVideoPath);
    }

    throw error;
  }
}
