import https from 'https';
import fs from 'fs';
import { pipeline } from 'stream';
import { promisify } from 'util';
import OpenAI from 'openai';

const pipelineAsync = promisify(pipeline);

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// Initialize OpenAI client with official SDK
const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
});

export const soraService = {
  /**
   * Submit a video generation job to Sora 2 API using official OpenAI SDK
   * Based on OpenAI Sora 2 API (2025)
   */
  async generateVideo(prompt, options = {}) {
    try {
      const {
        duration = 4, // seconds: 4, 8, or 12
        resolution = '720x1280', // Supported: '720x1280', '1280x720', '1024x1792', '1792x1024'
        fps = 30,
        model = 'sora-2', // 'sora-2' or 'sora-2-pro'
      } = options;

      console.log(`[SORA 2] Generating video with model: ${model}`);
      console.log(`Prompt: "${prompt}"`);
      console.log(`Duration: ${duration}s, Resolution: ${resolution}, FPS: ${fps}`);

      // Map common resolutions to Sora 2 supported sizes
      let size = resolution;
      if (resolution === '1080x1920') size = '720x1280'; // vertical
      if (resolution === '1920x1080') size = '1280x720'; // horizontal
      if (resolution === '1024x1024') size = '1024x1792'; // default to vertical

      // Map duration to valid seconds string values: "4", "8", or "12"
      // API only accepts these specific string values according to error message
      let secondsValue;
      if (duration <= 4) {
        secondsValue = "4";
      } else if (duration <= 8) {
        secondsValue = "8";
      } else {
        secondsValue = "12";
      }

      console.log(`Duration value being sent to API: "${secondsValue}" (type: ${typeof secondsValue}, original: ${duration})`);

      // Call the real Sora 2 API using official OpenAI SDK
      const creationJob = await openai.videos.create({
        model: model,
        prompt: prompt,
        seconds: secondsValue, // API expects "seconds" as string: "4", "8", or "12"
        size: size, // Resolution: '720x1280', '1280x720', '1024x1792', '1792x1024'
      });

      console.log(`✅ Sora job created: ${creationJob.id}`);
      console.log(`   Status: ${creationJob.status}`);

      return {
        jobId: creationJob.id,
        status: creationJob.status || 'processing',
        prompt,
        estimatedCompletionTime: Date.now() + (duration * 10000),
      };
    } catch (error) {
      console.error('❌ Sora API error:', error);

      // Handle specific error codes
      if (error.status === 401) {
        throw new Error('Invalid API key. Check your OPENAI_API_KEY in .env');
      }

      if (error.status === 404) {
        throw new Error('Sora 2 API not available for your account. Visit platform.openai.com to request access');
      }

      if (error.status === 429 || error.code === 'insufficient_quota') {
        throw new Error('Insufficient OpenAI quota. Add credits at platform.openai.com/settings/organization/billing');
      }

      throw error;
    }
  },

  /**
   * Check the status of a video generation job using official OpenAI SDK
   */
  async checkJobStatus(jobId) {
    try {
      // Use official SDK to retrieve video status
      const videoDetails = await openai.videos.retrieve(jobId);

      console.log(`Status check for ${jobId}: ${videoDetails.status}`);

      // Log full response for debugging
      console.log('Full video details:', JSON.stringify(videoDetails, null, 2));

      if (videoDetails.status === 'completed') {
        // Sora API doesn't return a URL in retrieve()
        // We need to use downloadContent() to get the actual video
        // Return ready status so the caller knows to download immediately
        return {
          jobId,
          status: 'completed',
          videoUrl: null, // Will be downloaded using downloadContent()
          duration: videoDetails.seconds,
          resolution: videoDetails.size,
          expiresAt: videoDetails.expires_at,
        };
      }

      if (videoDetails.status === 'failed' || videoDetails.status === 'error') {
        const errorObj = videoDetails.error || {};
        return {
          jobId,
          status: 'failed',
          error: errorObj.message || videoDetails.error_message || 'Unknown error',
          errorCode: errorObj.code || null,
        };
      }

      return {
        jobId,
        status: 'processing',
        progress: videoDetails.progress || null,
      };
    } catch (error) {
      console.error('❌ Sora status check error:', error);
      throw error;
    }
  },

  /**
   * Download generated video from Sora using downloadContent()
   * Note: Videos expire 1 hour after completion, must download immediately
   */
  async downloadVideo(jobId, destPath) {
    try {
      console.log(`⬇️ Downloading video ${jobId} using OpenAI SDK...`);

      // Use the official SDK method to download content
      const response = await openai.videos.downloadContent(jobId);

      // response is a Response object with the video binary data
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // Write to file
      fs.writeFileSync(destPath, buffer);

      console.log(`✅ Video downloaded to ${destPath} (${(buffer.length / 1024 / 1024).toFixed(2)} MB)`);
      return destPath;
    } catch (error) {
      console.error('❌ Download error:', error);

      if (error.status === 404) {
        throw new Error('Video expired or not found. Videos must be downloaded within 1 hour of completion.');
      }

      throw error;
    }
  },

  /**
   * Cancel a video generation job using official OpenAI SDK
   */
  async cancelJob(jobId) {
    try {
      // Use official SDK to cancel video generation
      await openai.videos.cancel(jobId);

      console.log(`✅ Cancelled job: ${jobId}`);
      return { jobId, status: 'cancelled' };
    } catch (error) {
      console.error('❌ Cancel job error:', error);
      throw error;
    }
  },

  /**
   * Get available Sora models
   */
  async getAvailableModels() {
    try {
      // Return the known models
      // In the future, this could query OpenAI's models endpoint
      return [
        {
          id: 'sora-2',
          name: 'Sora 2',
          maxDuration: 20,
          resolutions: ['1920x1080', '1080x1920', '1024x1024'],
          description: 'Fast and flexible for rapid prototyping',
        },
        {
          id: 'sora-2-pro',
          name: 'Sora 2 Pro',
          maxDuration: 90,
          resolutions: ['1920x1080', '1080x1920', '1024x1024', '3840x2160'],
          description: 'Higher quality for production environments',
        },
      ];
    } catch (error) {
      console.error('❌ Get models error:', error);
      throw error;
    }
  },

  /**
   * Estimate generation cost (in credits)
   */
  estimateCost(duration, model = 'sora-2') {
    // Based on OpenAI pricing: $0.10-$0.50 per second
    // We'll use credits where 1 credit = $0.10

    let costPerSecond = 1; // 1 credit per second for sora-2

    if (model === 'sora-2-pro') {
      costPerSecond = 5; // 5 credits per second for sora-2-pro
    }

    return Math.ceil(duration * costPerSecond);
  },
};
