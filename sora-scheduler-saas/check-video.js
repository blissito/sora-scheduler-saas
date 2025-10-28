import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function checkVideo() {
  try {
    const videoJobId = 'video_6901474d4cc08198b8653802126dc7e80f3f9bf53331eef1';
    console.log(`🔍 Consultando video: ${videoJobId}\n`);
    const video = await openai.videos.retrieve(videoJobId);
    console.log('\n🎬 Video completo:');
    console.log(JSON.stringify(video, null, 2));
    console.log('\n📋 Campos disponibles:', Object.keys(video));

    // Verificar métodos disponibles en openai.videos
    console.log('\n📋 Métodos disponibles en openai.videos:');
    console.log(Object.getOwnPropertyNames(Object.getPrototypeOf(openai.videos)));

    // Intentar descargar el contenido usando downloadContent
    console.log('\n⬇️ Descargando contenido del video...');
    try {
      const content = await openai.videos.downloadContent(videoJobId);
      console.log('✅ Content type:', typeof content);
      console.log('✅ Content constructor:', content.constructor.name);

      // Si es un Response, obtener la URL o el blob
      if (content.url) {
        console.log('🌐 URL:', content.url);
      }
      if (content.body) {
        console.log('📦 Body type:', typeof content.body, content.body.constructor.name);
      }

      // Intentar guardar el video
      import('fs').then(async ({ default: fs }) => {
        const arrayBuffer = await content.arrayBuffer();
        fs.writeFileSync('/tmp/test-video.mp4', Buffer.from(arrayBuffer));
        console.log('✅ Video guardado en /tmp/test-video.mp4');

        // Ver el tamaño
        const stats = fs.statSync('/tmp/test-video.mp4');
        console.log(`📊 Tamaño: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
      });
    } catch (e) {
      console.error('❌ downloadContent error:', e.message);
      console.error(e);
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

checkVideo();
