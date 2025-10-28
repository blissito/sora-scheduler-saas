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
const AgendaJobSchema = new mongoose.Schema({}, { strict: false, collection: 'agendaJobs' });
const AgendaJob = mongoose.model('AgendaJob', AgendaJobSchema);

console.log('📋 AGENDA JOBS (últimos 5):');
console.log('='.repeat(80));

const jobs = await AgendaJob.find()
  .sort({ lastModifiedDate: -1 })
  .limit(5)
  .lean();

if (jobs.length === 0) {
  console.log('ℹ️  No jobs found in Agenda');
} else {
  jobs.forEach((job, i) => {
    console.log(`\n${i + 1}. Job: ${job.name}`);
    console.log(`   ID: ${job._id}`);
    console.log(`   Data: ${JSON.stringify(job.data)}`);
    console.log(`   Next Run: ${job.nextRunAt || 'N/A'}`);
    console.log(`   Last Run: ${job.lastRunAt || 'Never'}`);
    console.log(`   Last Modified: ${job.lastModifiedDate}`);
    console.log(`   Locked At: ${job.lockedAt || 'Not locked'}`);
    console.log(`   Failed: ${job.failCount || 0} times`);
    if (job.failReason) {
      console.log(`   ❌ Fail Reason: ${job.failReason}`);
    }
    if (job.failedAt) {
      console.log(`   Failed At: ${job.failedAt}`);
    }
  });
}

await mongoose.disconnect();
console.log('\n✅ Disconnected from MongoDB');
