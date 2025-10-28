import OpenAI from 'openai';
import dotenv from 'dotenv';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const s3Client = new S3Client({
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

const VIDEO_JOB_ID = 'video_6901474d4cc08198b8653802126dc7e80f3f9bf53331eef1';
const SCHEDULED_VIDEO_ID = '690147499d6cb09cdc03dc3d';

async function recoverVideo() {
  try {
    // 1. Conectar a MongoDB
    console.log('📦 Conectando a MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ MongoDB conectado\n');

    // 2. Obtener el video de OpenAI
    console.log(`🔍 Consultando video en OpenAI: ${VIDEO_JOB_ID}`);
    const video = await openai.videos.retrieve(VIDEO_JOB_ID);
    console.log(`✅ Video status: ${video.status}`);
    console.log(`✅ Progress: ${video.progress}%`);

    if (video.status !== 'completed') {
      throw new Error(`Video no está completado. Status: ${video.status}`);
    }

    // 3. Descargar el video
    console.log('\n⬇️ Descargando video desde OpenAI...');
    const content = await openai.videos.downloadContent(VIDEO_JOB_ID);
    const arrayBuffer = await content.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    console.log(`✅ Video descargado: ${(buffer.length / 1024 / 1024).toFixed(2)} MB`);

    // 4. Subir a S3
    const fileName = `sora-videos/${SCHEDULED_VIDEO_ID}-${Date.now()}.mp4`;
    console.log(`\n☁️ Subiendo a S3: ${fileName}`);

    const uploadParams = {
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: fileName,
      Body: buffer,
      ContentType: 'video/mp4',
      ACL: 'public-read'
    };

    await s3Client.send(new PutObjectCommand(uploadParams));
    const s3Url = `${process.env.S3_PUBLIC_ENDPOINT}/${fileName}`;
    console.log(`✅ Video subido a S3: ${s3Url}`);

    // 5. Actualizar la base de datos
    console.log('\n💾 Actualizando base de datos...');

    // Actualizar VideoGeneration
    const VideoGeneration = mongoose.model('VideoGeneration', new mongoose.Schema({}, { strict: false }));
    const videoGeneration = await VideoGeneration.findOne({ soraJobId: VIDEO_JOB_ID });

    if (videoGeneration) {
      videoGeneration.status = 'completed';
      videoGeneration.videoUrl = s3Url;
      videoGeneration.completedAt = new Date();
      await videoGeneration.save();
      console.log('✅ VideoGeneration actualizado');
    } else {
      console.log('⚠️ No se encontró el registro de VideoGeneration');
    }

    // Actualizar ScheduledVideo
    const ScheduledVideo = mongoose.model('ScheduledVideo', new mongoose.Schema({}, { strict: false }));
    const scheduledVideo = await ScheduledVideo.findById(SCHEDULED_VIDEO_ID);

    if (scheduledVideo) {
      scheduledVideo.status = 'completed';
      scheduledVideo.videoUrl = s3Url;
      scheduledVideo.lastRunAt = new Date();
      await scheduledVideo.save();
      console.log('✅ ScheduledVideo actualizado');
    } else {
      console.log('⚠️ No se encontró el registro de ScheduledVideo');
    }

    console.log('\n🎉 ¡Video recuperado exitosamente!');
    console.log('='.repeat(80));
    console.log(`📹 Video ID: ${VIDEO_JOB_ID}`);
    console.log(`☁️ S3 URL: ${s3Url}`);
    console.log(`📊 Tamaño: ${(buffer.length / 1024 / 1024).toFixed(2)} MB`);
    console.log(`⏱️ Duración: ${video.seconds}s`);
    console.log(`📐 Resolución: ${video.size}`);
    console.log('='.repeat(80));

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
  } finally {
    await mongoose.disconnect();
    console.log('\n✅ Desconectado de MongoDB');
  }
}

recoverVideo();
