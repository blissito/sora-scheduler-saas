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

async function cleanAllVideos() {
  try {
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Delete all video generations
    console.log('🗑️  Deleting all video generations...');
    const deleteVideosResult = await VideoGeneration.deleteMany({});
    console.log(`✅ Deleted ${deleteVideosResult.deletedCount} video generation record(s)`);

    // Delete all scheduled videos
    console.log('\n🗑️  Deleting all scheduled videos...');
    const deleteScheduledResult = await ScheduledVideo.deleteMany({});
    console.log(`✅ Deleted ${deleteScheduledResult.deletedCount} scheduled video record(s)`);

    console.log('\n✨ Complete cleanup finished!');

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 MongoDB connection closed');
    process.exit(0);
  }
}

cleanAllVideos();
