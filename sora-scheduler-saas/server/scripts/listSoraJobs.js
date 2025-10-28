import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function listSoraJobs() {
  try {
    console.log('🔍 Consultando lista de jobs en Sora...\n');

    // Intentar listar todos los jobs de generación de video
    const jobs = await openai.videoGeneration.list();

    console.log(`📊 Total de jobs encontrados: ${jobs.data ? jobs.data.length : 0}\n`);

    if (jobs.data && jobs.data.length > 0) {
      console.log(`${'='.repeat(80)}`);

      for (const job of jobs.data) {
        console.log(`\n📹 Job ID: ${job.id}`);
        console.log(`   Status: ${job.status}`);
        console.log(`   Created: ${job.created_at || 'Unknown'}`);
        console.log(`   Model: ${job.model || 'Unknown'}`);

        if (job.prompt) {
          console.log(`   Prompt: ${job.prompt.substring(0, 60)}...`);
        }

        if (job.status === 'completed' && job.videos && job.videos.length > 0) {
          console.log(`   ✅ Videos disponibles: ${job.videos.length}`);
          for (let i = 0; i < job.videos.length; i++) {
            const video = job.videos[i];
            console.log(`      Video ${i + 1}:`);
            console.log(`         Download URL: ${video.download_url || 'N/A'}`);
            if (video.duration) {
              console.log(`         Duration: ${video.duration}s`);
            }
          }
        } else {
          console.log(`   Status: ${job.status}`);
        }

        console.log(`   ${'─'.repeat(78)}`);
      }

      console.log(`${'='.repeat(80)}\n`);
    } else {
      console.log('ℹ️  No se encontraron jobs\n');
    }

    // También intentar con el método beta
    try {
      console.log('\n🔍 Intentando con API beta...\n');
      const betaJobs = await openai.beta.chat.completions.list();
      console.log('Beta jobs:', betaJobs);
    } catch (betaError) {
      console.log('ℹ️  API beta no disponible:', betaError.message);
    }

  } catch (error) {
    console.error('❌ Error listando jobs de Sora:');
    console.error(`   Tipo: ${error.constructor.name}`);
    console.error(`   Mensaje: ${error.message}`);

    if (error.status) {
      console.error(`   Status: ${error.status}`);
    }

    if (error.error) {
      console.error(`   Error details:`, JSON.stringify(error.error, null, 2));
    }

    // Intentar alternativa: buscar en la documentación qué endpoints están disponibles
    console.log('\nℹ️  Intentando método alternativo...');

    try {
      // Ver si podemos acceder directamente a la API REST
      const response = await fetch('https://api.openai.com/v1/organization/video-generations', {
        headers: {
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
          'OpenAI-Beta': 'realtime=v1'
        }
      });

      if (response.ok) {
        const data = await response.json();
        console.log('✅ Respuesta alternativa:', JSON.stringify(data, null, 2));
      } else {
        console.log(`❌ Respuesta alternativa falló: ${response.status} ${response.statusText}`);
        const text = await response.text();
        console.log('Response:', text);
      }
    } catch (altError) {
      console.log('❌ Método alternativo también falló:', altError.message);
    }
  }
}

// Ejecutar el script
listSoraJobs();
