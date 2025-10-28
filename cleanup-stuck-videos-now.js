import mongoose from './sora-scheduler-saas/node_modules/mongoose/index.js';
import dotenv from './sora-scheduler-saas/node_modules/dotenv/lib/main.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, 'sora-scheduler-saas', '.env') });

// Connect to MongoDB
await mongoose.connect(process.env.MONGODB_URI);

console.log('✅ Connected to MongoDB\n');

// Define schemas
const VideoGenerationSchema = new mongoose.Schema({}, { strict: false, collection: 'videogenerations' });
const ScheduledVideoSchema = new mongoose.Schema({}, { strict: false, collection: 'scheduledvideos' });

const VideoGeneration = mongoose.model('VideoGeneration', VideoGenerationSchema);
const ScheduledVideo = mongoose.model('ScheduledVideo', ScheduledVideoSchema);

console.log('🧹 Finding and cleaning up stuck videos...\n');

// Find all stuck videos
const stuckVideos = await VideoGeneration.find({
  status: { $in: ['generating', 'processing', 'uploading_to_s3', 'generating_thumbnail', 'queued'] }
}).lean();

console.log(`Found ${stuckVideos.length} stuck videos\n`);

for (const video of stuckVideos) {
  console.log(`📹 Video ID: ${video._id}`);
  console.log(`   Status: ${video.status}`);
  console.log(`   Created: ${video.createdAt}`);

  const ageMinutes = Math.round((Date.now() - new Date(video.createdAt)) / 60000);
  console.log(`   Age: ${ageMinutes} minutes`);

  // Update video to failed
  await VideoGeneration.updateOne(
    { _id: video._id },
    {
      $set: {
        status: 'failed',
        errorMessage: `Cleaned up stuck video (was in ${video.status} state). This was likely caused by the old fire-and-forget job execution pattern.`,
        completedAt: new Date()
      }
    }
  );

  // Update scheduled video to failed
  if (video.scheduledVideoId) {
    await ScheduledVideo.updateOne(
      { _id: video.scheduledVideoId },
      {
        $set: {
          status: 'failed',
          errorMessage: 'Video generation was stuck and has been cleaned up. Please try generating again.'
        }
      }
    );
  }

  console.log(`   ✅ Marked as failed\n`);
}

console.log(`\n✅ Cleanup complete! ${stuckVideos.length} videos cleaned up`);
console.log(`\nNote: Credits should be refunded automatically by the cleanup job that runs every 5 minutes.`);
console.log(`Or you can trigger it manually by restarting the server.\n`);

await mongoose.disconnect();
console.log('✅ Disconnected from MongoDB');
