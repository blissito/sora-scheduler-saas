import Agenda from 'agenda';
import mongoose from 'mongoose';

let agenda;

export async function initAgenda() {
  console.log('\n📋 Initializing Agenda with MongoDB URI directly');

  // Use MongoDB URI directly instead of mongoose.connection
  // This is more reliable for Agenda.js
  const mongoConnectionString = process.env.MONGODB_URI;

  agenda = new Agenda({
    db: {
      address: mongoConnectionString,
      collection: 'agendaJobs'
    },
    processEvery: '10 seconds',
    maxConcurrency: 5,
    defaultConcurrency: 2,
    defaultLockLifetime: 600000, // 10 minutes for long-running video generation
    lockLimit: 0, // No limit on locked jobs
    defaultLockLimit: 0
  });

  console.log('📋 Agenda instance created with direct MongoDB connection');

  // Define job processors
  const { generateVideoJob } = await import('../jobs/generateVideo.js');
  const { uploadToYoutubeJob } = await import('../jobs/uploadToYoutube.js');
  const { cleanupStuckVideosJob } = await import('../jobs/cleanupStuckVideos.js');

  agenda.define('generate_video', {
    priority: 'high',
    concurrency: 2,
    lockLifetime: 600000 // 10 minutes for video generation
  }, generateVideoJob);
  console.log('✅ Defined generate_video job handler');

  agenda.define('upload_to_youtube', {
    priority: 'normal',
    concurrency: 3,
    lockLifetime: 300000 // 5 minutes for YouTube upload
  }, uploadToYoutubeJob);
  console.log('✅ Defined upload_to_youtube job handler');

  agenda.define('cleanup_stuck_videos', {
    priority: 'low',
    concurrency: 1,
    lockLifetime: 120000 // 2 minutes for cleanup
  }, cleanupStuckVideosJob);
  console.log('✅ Defined cleanup_stuck_videos job handler');

  // Event handlers - MUST be registered before start()
  // NOTE: 'ready' event won't fire when using mongoose.connection because
  // the connection is already established. The 'ready' event only fires
  // when Agenda creates its own new connection.

  agenda.on('error', (error) => {
    console.error('\n❌ ===============================================');
    console.error('❌ Agenda.js ERROR:', error);
    console.error('❌ ===============================================\n');
  });

  agenda.on('start', (job) => {
    console.log(`\n🔄 [AGENDA] Job "${job.attrs.name}" STARTING (ID: ${job.attrs._id})`);
  });

  agenda.on('complete', (job) => {
    console.log(`✅ [AGENDA] Job "${job.attrs.name}" COMPLETED (ID: ${job.attrs._id})\n`);
  });

  agenda.on('fail', (err, job) => {
    console.error(`\n❌ [AGENDA] Job "${job.attrs.name}" FAILED (ID: ${job.attrs._id})`);
    console.error(`❌ [AGENDA] Error:`, err);
    console.error('');
  });

  // Start agenda FIRST
  console.log('⏳ Starting Agenda.js...');
  await agenda.start();
  console.log('✅ Agenda.js started successfully');

  // Schedule recurring cleanup job (every 5 minutes) - AFTER start()
  await agenda.every('5 minutes', 'cleanup_stuck_videos');
  console.log('✅ Scheduled cleanup_stuck_videos to run every 5 minutes');

  console.log('\n🎉 ===============================================');
  console.log('✅ Agenda.js is ready and processing jobs!');
  console.log('🎉 ===============================================\n');
}

export function getAgenda() {
  if (!agenda) {
    throw new Error('Agenda not initialized. Call initAgenda() first.');
  }
  return agenda;
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  if (agenda) {
    await agenda.stop();
    console.log('Agenda.js stopped');
  }
});

process.on('SIGINT', async () => {
  if (agenda) {
    await agenda.stop();
    console.log('Agenda.js stopped');
  }
});
