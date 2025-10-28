import VideoGeneration from '../models/VideoGeneration.js';
import ScheduledVideo from '../models/ScheduledVideo.js';
import Notification from '../models/Notification.js';
import { quotaService } from '../services/quota.service.js';

/**
 * Cleanup job that finds and handles stuck video generations
 * Runs every 5 minutes to detect videos that are stuck in processing states
 */
export async function cleanupStuckVideosJob(job) {
  console.log('🧹 Starting cleanup of stuck videos...');

  const STUCK_THRESHOLD = 15 * 60 * 1000; // 15 minutes
  const stuckCutoffTime = new Date(Date.now() - STUCK_THRESHOLD);

  try {
    // Find videos stuck in intermediate states
    const stuckVideos = await VideoGeneration.find({
      status: { $in: ['generating', 'processing', 'uploading_to_s3', 'generating_thumbnail'] },
      startedAt: { $lt: stuckCutoffTime }
    }).populate('scheduledVideoId');

    console.log(`📊 Found ${stuckVideos.length} stuck videos`);

    for (const video of stuckVideos) {
      try {
        const ageMinutes = Math.round((Date.now() - new Date(video.startedAt)) / 60000);
        console.log(`⚠️  Handling stuck video ${video._id} (age: ${ageMinutes} min, status: ${video.status})`);

        // Mark video as failed
        video.status = 'failed';
        video.errorMessage = `Video generation timeout after ${ageMinutes} minutes. Job may have been interrupted by server restart.`;
        video.completedAt = new Date();
        await video.save();

        // Mark scheduled video as failed
        if (video.scheduledVideoId) {
          const scheduledVideo = await ScheduledVideo.findById(video.scheduledVideoId);
          if (scheduledVideo && scheduledVideo.status !== 'failed') {
            scheduledVideo.status = 'failed';
            scheduledVideo.errorMessage = video.errorMessage;
            await scheduledVideo.save();

            // Refund credits if they were deducted
            const creditsToRefund = video.metadata?.creditsCharged || scheduledVideo.creditsRequired || 1;

            try {
              await quotaService.refundCredits(
                video.userId,
                creditsToRefund,
                `Video generation timeout: ${video.errorMessage}`,
                video._id
              );
              console.log(`💰 Refunded ${creditsToRefund} credits to user ${video.userId}`);
            } catch (refundError) {
              console.error(`❌ Failed to refund credits for video ${video._id}:`, refundError);

              // Create urgent notification about refund failure
              await Notification.create({
                userId: video.userId,
                type: 'refund_failed',
                title: 'URGENT: Credit Refund Failed',
                message: `Failed to automatically refund ${creditsToRefund} credits after generation timeout. Please contact support.`,
                videoId: video._id
              });
            }
          }
        }

        // Notify user about failure
        await Notification.create({
          userId: video.userId,
          type: 'generation_failed',
          title: 'Video Generation Failed',
          message: `Your video generation timed out after ${ageMinutes} minutes. Your credits have been refunded.`,
          videoId: video._id
        });

        console.log(`✅ Cleaned up stuck video ${video._id}`);
      } catch (error) {
        console.error(`❌ Error cleaning up video ${video._id}:`, error);
      }
    }

    console.log(`✅ Cleanup completed. Processed ${stuckVideos.length} stuck videos`);

    return {
      processedCount: stuckVideos.length,
      timestamp: new Date()
    };
  } catch (error) {
    console.error('❌ Error in cleanupStuckVideosJob:', error);
    throw error;
  }
}
