import VideoGeneration from '../models/VideoGeneration.js';
import ScheduledVideo from '../models/ScheduledVideo.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { getAgenda } from '../config/agenda.js';
import { soraService } from '../services/sora.service.js';
import { s3Service } from '../services/s3.service.js';
import { quotaService } from '../services/quota.service.js';
import { emailService } from '../services/email.service.js';
import fs from 'fs';
import path from 'path';

export async function generateVideoJob(job) {
  const { scheduledVideoId } = job.attrs.data;

  console.log(`\n${'='.repeat(80)}`);
  console.log(`🎬 [JOB START] Video generation for: ${scheduledVideoId}`);
  console.log(`${'='.repeat(80)}\n`);

  let videoGeneration;
  let scheduledVideo;
  let tempVideoPath;
  let creditsDeducted = false;
  let deductedAmount = 0;

  try {
    scheduledVideo = await ScheduledVideo.findById(scheduledVideoId)
      .populate('userId');

    if (!scheduledVideo) {
      throw new Error('Scheduled video not found');
    }

    const user = await User.findById(scheduledVideo.userId);
    console.log(`[${scheduledVideoId}] 👤 User: ${user.email}`);
    console.log(`[${scheduledVideoId}] 📝 Prompt: "${scheduledVideo.prompt.substring(0, 60)}..."`);
    console.log(`[${scheduledVideoId}] ⏱️  Duration: ${scheduledVideo.duration}s`);

    // CRITICAL STEP 1: Validate S3 access BEFORE anything else
    console.log(`[${scheduledVideoId}] 🔍 Validating S3 access...`);
    await s3Service.validateS3Access();
    console.log(`[${scheduledVideoId}] ✅ S3 access validated`);

    // CRITICAL STEP 2: Validate quotas (credits + storage)
    const estimatedSize = 50 * 1024 * 1024; // Estimate 50MB per video
    console.log(`[${scheduledVideoId}] 📊 Validating quotas...`);
    await quotaService.validateGeneration(scheduledVideo.userId, estimatedSize);
    console.log(`[${scheduledVideoId}] ✅ Quotas validated`);

    // CRITICAL STEP 3: Deduct credits BEFORE calling Sora API
    // This is important because if Sora charges us, we've already deducted from user
    deductedAmount = scheduledVideo.creditsRequired || 1;
    console.log(`[${scheduledVideoId}] 💳 Deducting ${deductedAmount} credits BEFORE API call...`);
    await quotaService.deductCredits(
      scheduledVideo.userId,
      deductedAmount,
      'video_generation',
      null
    );
    creditsDeducted = true;
    console.log(`[${scheduledVideoId}] ✅ Credits deducted successfully`);

    // Update scheduled video status
    scheduledVideo.status = 'processing';
    scheduledVideo.lastRunAt = new Date();
    await scheduledVideo.save();

    // Create video generation record
    videoGeneration = await VideoGeneration.create({
      scheduledVideoId,
      userId: scheduledVideo.userId,
      status: 'generating',
      metadata: {
        model: scheduledVideo.model,
        prompt: scheduledVideo.prompt,
        creditsCharged: deductedAmount
      },
      startedAt: new Date()
    });

    console.log(`[${scheduledVideoId}] 📝 Video generation record created: ${videoGeneration._id}`);

    // Step 4: NOW call Sora API to generate video (money is safe now)
    console.log(`[${scheduledVideoId}] 🤖 Calling Sora API...`);
    const soraJob = await soraService.generateVideo(scheduledVideo.prompt, {
      duration: scheduledVideo.duration || 5,
      resolution: scheduledVideo.aspectRatio || '1080x1920',
      fps: 30
    });

    videoGeneration.soraJobId = soraJob.jobId;
    await videoGeneration.save();

    console.log(`[${scheduledVideoId}] ✅ Sora job started: ${soraJob.jobId}`);

    // Step 2: Poll for completion (max 10 minutes)
    let attempts = 0;
    const maxAttempts = 60; // 60 attempts * 10s = 10 minutes
    let soraStatus;

    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10s

      soraStatus = await soraService.checkJobStatus(soraJob.jobId);

      console.log(`[${scheduledVideoId}] ⏳ Polling Sora (${attempts + 1}/${maxAttempts}): ${soraStatus.status}`);

      if (soraStatus.status === 'completed') {
        break;
      }

      if (soraStatus.status === 'failed') {
        // Check if it's a moderation block
        const errorMessage = soraStatus.error || 'Unknown error';
        const isModerationBlock = errorMessage.includes('moderation') ||
                                  soraStatus.errorCode === 'moderation_blocked';

        videoGeneration.status = 'failed';
        videoGeneration.errorMessage = errorMessage;
        await videoGeneration.save();

        if (isModerationBlock) {
          throw new Error(`MODERATION_BLOCKED: ${errorMessage}`);
        } else {
          throw new Error(`Sora generation failed: ${errorMessage}`);
        }
      }

      attempts++;
    }

    if (soraStatus.status !== 'completed') {
      throw new Error('Video generation timeout');
    }

    console.log(`[${scheduledVideoId}] ✅ Sora generation completed`);

    // Step 3: Download video to temp location
    // Note: Videos expire 1 hour after completion, download immediately
    tempVideoPath = `/tmp/${videoGeneration._id}.mp4`;
    console.log(`[${scheduledVideoId}] ⬇️  Downloading video from Sora...`);
    await soraService.downloadVideo(soraJob.jobId, tempVideoPath);

    console.log(`[${scheduledVideoId}] ✅ Video downloaded to ${tempVideoPath}`);

    // Step 5: Upload to S3 (only video, thumbnail is optional)
    videoGeneration.status = 'uploading_to_s3';
    await videoGeneration.save();

    // Store videos organized by user email for easy management
    const videoKey = `sora-videos/${user.email}/${videoGeneration._id}.mp4`;

    // Upload just the video file
    const videoUpload = await s3Service.uploadFile(
      tempVideoPath,
      videoKey,
      'video/mp4'
    );

    // Get video metadata
    const videoMetadata = await s3Service.getVideoMetadata(tempVideoPath);

    // Generate public URL (bucket is public)
    const videoUrl = s3Service.getPublicUrl(videoKey);

    videoGeneration.s3Key = videoUpload.s3Key;
    videoGeneration.videoUrl = videoUrl;
    videoGeneration.fileSizeBytes = videoUpload.sizeBytes;
    videoGeneration.durationSeconds = Math.floor(videoMetadata.duration);
    videoGeneration.resolution = videoMetadata.resolution;
    videoGeneration.status = 'completed';
    await videoGeneration.save();

    console.log(`[${scheduledVideoId}] ☁️  Uploaded to S3: ${videoUpload.s3Key}`);

    // Step 6: Update storage quota
    await quotaService.addStorageUsage(
      scheduledVideo.userId,
      videoUpload.sizeBytes
    );

    console.log(`[${scheduledVideoId}] 📦 Storage quota updated`);

    // Step 7: Clean up temp file
    if (fs.existsSync(tempVideoPath)) {
      fs.unlinkSync(tempVideoPath);
      console.log(`[${scheduledVideoId}] 🗑️  Temp file cleaned up`);
    }

    // Step 8: Schedule YouTube upload (if needed)
    if (scheduledVideo.channelId) {
      const agenda = getAgenda();
      await agenda.now('upload_to_youtube', {
        videoGenerationId: videoGeneration._id.toString()
      });
      console.log(`[${scheduledVideoId}] 📤 YouTube upload job scheduled`);
    }

    // Update scheduled video
    scheduledVideo.status = 'completed';
    await scheduledVideo.save();

    console.log(`\n${'='.repeat(80)}`);
    console.log(`[${scheduledVideoId}] ✅ [JOB COMPLETE] Video generation completed successfully!`);
    console.log(`${'='.repeat(80)}\n`);

    return videoGeneration;

  } catch (error) {
    console.error('❌ Error in generateVideoJob:', error);

    // Determine if it's a moderation block
    const isModerationBlock = error.message.includes('MODERATION_BLOCKED');
    const errorType = isModerationBlock ? 'moderation_blocked' : 'generation_failed';

    // CRITICAL: Refund credits if we deducted them but failed
    if (creditsDeducted && scheduledVideo?.userId) {
      try {
        console.log(`💰 Attempting to refund ${deductedAmount} credits (reason: ${errorType})...`);

        // Use proper reason for refund
        const refundReason = isModerationBlock
          ? 'Content blocked by moderation system'
          : 'Video generation technical failure';

        await quotaService.refundCredits(
          scheduledVideo.userId,
          deductedAmount,
          refundReason,
          videoGeneration?._id
        );
        console.log(`✅ Credits refunded successfully`);

        // Send notification about the refund
        const notificationType = isModerationBlock ? 'generation_failed' : 'generation_failed';
        const notificationTitle = isModerationBlock
          ? '⚠️ Content Blocked by Moderation'
          : '❌ Video Generation Failed';
        const notificationMessage = isModerationBlock
          ? `Your video was blocked by OpenAI's moderation system. Your ${deductedAmount} credits have been refunded. Please review OpenAI's content policy and try again with different content.`
          : `Video generation failed. Your ${deductedAmount} credits have been refunded automatically.`;

        await Notification.create({
          userId: scheduledVideo.userId,
          type: notificationType,
          title: notificationTitle,
          message: notificationMessage,
          videoId: videoGeneration?._id,
          metadata: {
            refunded: true,
            refundAmount: deductedAmount,
            errorType: errorType,
            originalError: error.message
          }
        });

      } catch (refundError) {
        console.error('❌ CRITICAL: Failed to refund credits:', refundError);
        // This shouldn't happen, but if it does, we need urgent attention
      }
    }

    // Update status
    if (videoGeneration) {
      videoGeneration.status = 'failed';
      videoGeneration.errorMessage = error.message;
      await videoGeneration.save();
    }

    if (scheduledVideo) {
      scheduledVideo.status = 'failed';
      scheduledVideo.errorMessage = error.message;
      await scheduledVideo.save();
    }

    // Send notification
    if (scheduledVideo?.userId) {
      const user = await User.findById(scheduledVideo.userId);

      await Notification.create({
        userId: scheduledVideo.userId,
        type: 'generation_failed',
        title: 'Video Generation Failed',
        message: `Failed to generate video: ${error.message}. Your credits have been refunded.`,
        videoId: videoGeneration?._id
      });

      // Send email
      if (user) {
        await emailService.sendVideoFailedEmail(user.email, {
          prompt: scheduledVideo.prompt,
          errorMessage: error.message,
          creditsRefunded: creditsDeducted ? deductedAmount : 0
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
