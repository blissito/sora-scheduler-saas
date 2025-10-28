require('dotenv').config();
const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const VIDEO_JOB_ID = 'video_6901474d4cc08198b8653802126dc7e80f3f9bf53331eef1';

async function checkStatus() {
  try {
    console.log('🔍 Consultando estado del video en OpenAI API...');
    console.log(`📹 Job ID: ${VIDEO_JOB_ID}\n`);

    const job = await openai.videoGeneration.retrieve(VIDEO_JOB_ID);

    console.log('📊 ESTADO DEL VIDEO:');
    console.log('='.repeat(80));
    console.log(`Status: ${job.status}`);
    console.log(`Created: ${new Date(job.created_at * 1000).toLocaleString()}`);

    if (job.status === 'completed') {
      console.log('✅ VIDEO COMPLETADO!');
      console.log(`\n📥 Download URL: ${job.video?.url || 'No disponible'}`);
      console.log(`Duration: ${job.duration}s`);
      console.log(`Resolution: ${job.resolution}`);
    } else if (job.status === 'failed') {
      console.log('❌ VIDEO FALLIDO');
      console.log(`Error: ${job.error?.message || 'Sin mensaje de error'}`);
    } else if (job.status === 'processing' || job.status === 'generating') {
      console.log('⏳ VIDEO EN PROCESO...');
      console.log('El video aún se está generando. Esto puede tomar varios minutos.');
    } else {
      console.log(`⚠️  Estado desconocido: ${job.status}`);
    }

    console.log('='.repeat(80));
    console.log('\n📋 Respuesta completa:');
    console.log(JSON.stringify(job, null, 2));

  } catch (error) {
    console.error('❌ Error al consultar OpenAI:', error.message);
    if (error.status) {
      console.error(`HTTP Status: ${error.status}`);
    }
  }
}

checkStatus();
