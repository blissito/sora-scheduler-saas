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

// Get latest videos
console.log('📹 SCHEDULED VIDEOS (últimos 5):');
console.log('='.repeat(80));
const scheduledVideos = await ScheduledVideo.find()
  .sort({ createdAt: -1 })
  .limit(5)
  .lean();

scheduledVideos.forEach((video, i) => {
  console.log(`\n${i + 1}. ID: ${video._id}`);
  console.log(`   Status: ${video.status}`);
  console.log(`   Prompt: ${video.prompt?.substring(0, 60)}...`);
  console.log(`   Model: ${video.model}`);
  console.log(`   Duration: ${video.duration}s`);
  console.log(`   Created: ${video.createdAt}`);
  console.log(`   Last Run: ${video.lastRunAt || 'Never'}`);
  if (video.errorMessage) {
    console.log(`   ❌ Error: ${video.errorMessage}`);
  }
});

console.log('\n' + '='.repeat(80));
console.log('🎬 VIDEO GENERATIONS (últimos 5):');
console.log('='.repeat(80));
const videoGenerations = await VideoGeneration.find()
  .sort({ createdAt: -1 })
  .limit(5)
  .lean();

videoGenerations.forEach((video, i) => {
  console.log(`\n${i + 1}. ID: ${video._id}`);
  console.log(`   Status: ${video.status}`);
  console.log(`   Scheduled Video ID: ${video.scheduledVideoId}`);
  console.log(`   Sora Job ID: ${video.soraJobId || 'No job ID yet'}`);
  console.log(`   Video URL: ${video.videoUrl ? 'Yes' : 'No'}`);
  console.log(`   Started: ${video.startedAt || 'Not started'}`);
  console.log(`   Completed: ${video.completedAt || 'Not completed'}`);
  if (video.errorMessage) {
    console.log(`   ❌ Error: ${video.errorMessage}`);
  }
});

// Check for stuck videos
console.log('\n' + '='.repeat(80));
console.log('⚠️  VIDEOS STUCK IN PROCESSING/GENERATING:');
console.log('='.repeat(80));

const stuckVideos = await VideoGeneration.find({
  status: { $in: ['generating', 'processing', 'uploading_to_s3'] },
  createdAt: { $lt: new Date(Date.now() - 10 * 60 * 1000) } // Older than 10 minutes
}).lean();

if (stuckVideos.length === 0) {
  console.log('✅ No stuck videos found');
} else {
  stuckVideos.forEach((video, i) => {
    console.log(`\n${i + 1}. ID: ${video._id}`);
    console.log(`   Status: ${video.status}`);
    console.log(`   Age: ${Math.round((Date.now() - new Date(video.createdAt)) / 60000)} minutes`);
    console.log(`   Sora Job ID: ${video.soraJobId || 'No job ID'}`);
  });
}

// Check agenda jobs
console.log('\n' + '='.repeat(80));
console.log('⚙️  AGENDA JOBS:');
console.log('='.repeat(80));

const AgendaJobSchema = new mongoose.Schema({}, { strict: false, collection: 'agendaJobs' });
const AgendaJob = mongoose.model('AgendaJob', AgendaJobSchema);

const agendaJobs = await AgendaJob.find({
  name: 'generate_video'
}).sort({ lastModifiedDate: -1 }).limit(5).lean();

if (agendaJobs.length === 0) {
  console.log('ℹ️  No generate_video jobs found in Agenda');
} else {
  agendaJobs.forEach((job, i) => {
    console.log(`\n${i + 1}. Job ID: ${job._id}`);
    console.log(`   Name: ${job.name}`);
    console.log(`   Next Run: ${job.nextRunAt || 'N/A'}`);
    console.log(`   Last Modified: ${job.lastModifiedDate}`);
    console.log(`   Scheduled Video ID: ${job.data?.scheduledVideoId}`);
    console.log(`   Failed Count: ${job.failCount || 0}`);
    if (job.failReason) {
      console.log(`   ❌ Fail Reason: ${job.failReason}`);
    }
  });
}

await mongoose.disconnect();
console.log('\n✅ Disconnected from MongoDB');
