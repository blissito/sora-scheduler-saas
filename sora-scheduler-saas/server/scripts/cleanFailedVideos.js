import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Import models
import VideoGeneration from '../models/VideoGeneration.js';
import ScheduledVideo from '../models/ScheduledVideo.js';

async function cleanFailedVideos() {
  try {
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Find all failed video generations
    const failedVideos = await VideoGeneration.find({ status: 'failed' });
    console.log(`📊 Found ${failedVideos.length} failed video generation(s)`);

    if (failedVideos.length === 0) {
      console.log('✅ No failed videos to clean');
      process.exit(0);
    }

    // Get the scheduledVideoIds
    const scheduledVideoIds = failedVideos.map(v => v.scheduledVideoId);

    console.log('\n🗑️  Deleting failed video generations...');
    const deleteVideosResult = await VideoGeneration.deleteMany({ status: 'failed' });
    console.log(`✅ Deleted ${deleteVideosResult.deletedCount} video generation record(s)`);

    console.log('\n🗑️  Deleting associated scheduled videos...');
    const deleteScheduledResult = await ScheduledVideo.deleteMany({
      _id: { $in: scheduledVideoIds }
    });
    console.log(`✅ Deleted ${deleteScheduledResult.deletedCount} scheduled video record(s)`);

    console.log('\n✨ Cleanup completed successfully!');

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 MongoDB connection closed');
    process.exit(0);
  }
}

cleanFailedVideos();
