import dotenv from 'dotenv';
import OpenAI from 'openai';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Los IDs de los jobs que se generaron exitosamente
const jobIds = [
  'video_69013ba4e57881939472d20dbab4d5f9076155d1dfe5f917',
  'video_69013cc84c5881909f82ab3412e8bd070e98484c8dd103a4'
];

async function recoverVideos() {
  for (const jobId of jobIds) {
    try {
      console.log(`\n🔍 Recuperando video: ${jobId}`);
      const videoDetails = await openai.videos.retrieve(jobId);

      console.log('📊 Status:', videoDetails.status);

      if (videoDetails.status === 'completed') {
        console.log('✅ Video completado! Intentando descargar...');

        // Intentar obtener el contenido del video directamente
        try {
          // Intentar método 1: download endpoint
          console.log('Método 1: Usando endpoint download...');
          const response = await fetch(`https://api.openai.com/v1/videos/${jobId}/download`, {
            headers: {
              'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
            }
          });

          if (response.ok) {
            console.log('✅ Download URL obtenida!');
            const downloadUrl = response.url || await response.text();
            console.log('URL:', downloadUrl);
          } else {
            console.log('❌ Download endpoint no disponible:', response.status);

            // Intentar método 2: content endpoint
            console.log('\nMétodo 2: Intentando endpoint content...');
            const contentResponse = await fetch(`https://api.openai.com/v1/videos/${jobId}/content`, {
              headers: {
                'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
              }
            });

            if (contentResponse.ok) {
              console.log('✅ Content URL obtenida!');
              console.log('URL:', contentResponse.url);
            } else {
              console.log('❌ Content endpoint tampoco disponible:', contentResponse.status);
            }
          }
        } catch (fetchError) {
          console.error('Error en fetch:', fetchError.message);
        }
      }

    } catch (error) {
      console.error(`❌ Error recuperando ${jobId}:`, error.message);
    }
  }
}

recoverVideos();
