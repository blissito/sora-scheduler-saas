import mongoose from 'mongoose';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import fs from 'fs';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Connect to MongoDB
await mongoose.connect(process.env.MONGODB_URI);

// Import models
const VideoGeneration = mongoose.model('VideoGeneration', new mongoose.Schema({}, { strict: false }));
const ScheduledVideo = mongoose.model('ScheduledVideo', new mongoose.Schema({}, { strict: false }));

async function recoverLatestVideo() {
  try {
    // Find the most recent video generation
    const latestVideo = await VideoGeneration.findOne()
      .sort({ createdAt: -1 })
      .limit(1);

    if (!latestVideo) {
      console.log('❌ No videos found');
      return;
    }

    console.log('\n📹 Último video encontrado:');
    console.log('ID:', latestVideo._id);
    console.log('Estado:', latestVideo.status);
    console.log('Sora Job ID:', latestVideo.soraJobId);
    console.log('Creado:', latestVideo.createdAt);

    if (!latestVideo.soraJobId) {
      console.log('❌ No tiene soraJobId');
      return;
    }

    // Check status in Sora
    console.log('\n🔍 Verificando estado en Sora...');
    const videoDetails = await openai.videos.retrieve(latestVideo.soraJobId);
    console.log('Estado en Sora:', videoDetails.status);
    console.log('Expira:', new Date(videoDetails.expires_at * 1000).toLocaleString());
    console.log('\n📋 Detalles completos:');
    console.log(JSON.stringify(videoDetails, null, 2));

    if (videoDetails.status === 'completed') {
      const now = Date.now() / 1000;
      if (videoDetails.expires_at < now) {
        console.log('❌ El video ya expiró');
        return;
      }

      const timeLeft = Math.floor((videoDetails.expires_at - now) / 60);
      console.log(`✅ Video disponible! Quedan ${timeLeft} minutos para descargarlo`);

      // Download the video
      console.log('\n⬇️ Descargando video...');
      const response = await openai.videos.downloadContent(latestVideo.soraJobId);
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const filename = `/tmp/recovered-video-${latestVideo._id}.mp4`;
      fs.writeFileSync(filename, buffer);
      console.log(`✅ Video guardado: ${filename}`);
      console.log(`📊 Tamaño: ${(buffer.length / 1024 / 1024).toFixed(2)} MB`);

      // Update the database
      latestVideo.status = 'downloaded_locally';
      latestVideo.localPath = filename;
      await latestVideo.save();
      console.log('✅ Base de datos actualizada');

    } else {
      console.log(`⏳ Video todavía en proceso: ${videoDetails.status}`);
      if (videoDetails.progress) {
        console.log(`📊 Progreso: ${videoDetails.progress}%`);
      }
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.status === 404) {
      console.log('💡 El video ya no está disponible (expiró después de 1 hora)');
    }
  } finally {
    await mongoose.disconnect();
  }
}

recoverLatestVideo();
