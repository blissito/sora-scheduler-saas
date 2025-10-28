import mongoose from 'mongoose';
import OpenAI from 'openai';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';
import VideoGeneration from '../models/VideoGeneration.js';
import User from '../models/User.js';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const bucketName = process.env.TIGRIS_BUCKET_NAME || process.env.BUCKET_NAME || process.env.AWS_BUCKET_NAME;

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'auto',
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

async function recoverVideos() {
  try {
    console.log('🔄 Conectando a MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Conectado a MongoDB\n');

    // Primero, ver TODOS los videos con soraJobId
    const allVideosWithJobId = await VideoGeneration.find({
      soraJobId: { $exists: true, $ne: null }
    }).populate('userId');

    console.log(`\n📊 Todos los videos con Job ID en la base de datos:`);
    console.log(`${'='.repeat(80)}`);

    for (const video of allVideosWithJobId) {
      console.log(`\n📹 ID: ${video._id}`);
      console.log(`   Status: ${video.status}`);
      console.log(`   Job ID: ${video.soraJobId}`);
      console.log(`   Video URL: ${video.videoUrl || 'NO'}`);
      console.log(`   Usuario: ${video.userId?.email || 'Unknown'}`);
      console.log(`   Prompt: ${video.prompt ? video.prompt.substring(0, 60) + '...' : 'N/A'}`);
    }

    console.log(`\n${'='.repeat(80)}\n`);

    // Buscar videos completados que no tengan videoUrl
    const completedVideos = await VideoGeneration.find({
      status: 'completed',
      $or: [
        { videoUrl: { $exists: false } },
        { videoUrl: null },
        { videoUrl: '' }
      ],
      soraJobId: { $exists: true, $ne: null }
    }).populate('userId');

    console.log(`📊 Videos completados sin URL: ${completedVideos.length}`);

    // También buscar videos con status "processing" que tengan jobId
    const processingVideos = await VideoGeneration.find({
      status: 'processing',
      soraJobId: { $exists: true, $ne: null }
    }).populate('userId');

    console.log(`📊 Videos en "processing" con Job ID: ${processingVideos.length}`);

    // También buscar videos FAILED que tengan jobId (por si acaso el video sí se generó en Sora)
    const failedVideos = await VideoGeneration.find({
      status: 'failed',
      soraJobId: { $exists: true, $ne: null }
    }).populate('userId');

    console.log(`📊 Videos en "failed" con Job ID: ${failedVideos.length}`);

    // Combinar todos los arrays
    const videosToRecover = [...completedVideos, ...processingVideos, ...failedVideos];
    console.log(`📊 Total de videos a intentar recuperar: ${videosToRecover.length}\n`);

    for (const video of videosToRecover) {
      console.log(`\n${'='.repeat(80)}`);
      console.log(`📹 Procesando video: ${video._id}`);
      console.log(`🆔 Job ID: ${video.soraJobId}`);
      console.log(`👤 Usuario: ${video.userId?.email || 'Unknown'}`);
      console.log(`📝 Prompt: ${video.prompt ? video.prompt.substring(0, 60) + '...' : 'N/A'}`);

      try {
        console.log(`\n🔍 Consultando estado del video en Sora...`);

        // Obtener el estado del video usando el método correcto
        const videoResult = await openai.videos.retrieve(video.soraJobId);

        console.log(`\n📦 Respuesta completa de Sora:`);
        console.log(JSON.stringify(videoResult, null, 2));

        if (!videoResult) {
          console.log(`⚠️  No se recibió respuesta de Sora para este Job ID`);
          continue;
        }

        console.log(`\n📊 Estado: ${videoResult.status}`);

        if (videoResult.status === 'completed') {
          console.log(`✅ Video encontrado en Sora con status completed`);

          // Descargar el video usando downloadContent
          console.log(`\n⬇️  Descargando video con downloadContent()...`);
          const videoContent = await openai.videos.downloadContent(video.soraJobId, { variant: 'video' });
          const videoBlob = await videoContent.blob();
          const videoBuffer = Buffer.from(await videoBlob.arrayBuffer());

          console.log(`✅ Video descargado (${(videoBuffer.length / 1024 / 1024).toFixed(2)} MB)`);

          // Subir a S3
          const s3Key = `videos/${video.userId._id}/${video._id}.mp4`;
          console.log(`\n☁️  Subiendo a S3: ${s3Key}`);

          const uploadCommand = new PutObjectCommand({
            Bucket: bucketName,
            Key: s3Key,
            Body: videoBuffer,
            ContentType: 'video/mp4'
          });

          await s3Client.send(uploadCommand);

          const videoUrl = `https://fly.storage.tigris.dev/${bucketName}/${s3Key}`;
          console.log(`✅ Video subido a S3`);
          console.log(`🔗 URL: ${videoUrl}`);

          // Actualizar el registro en la base de datos
          console.log(`\n💾 Actualizando base de datos...`);
          video.videoUrl = videoUrl;
          video.s3Key = s3Key;
          video.status = 'completed';
          video.metadata = {
            ...video.metadata,
            recovered: true,
            recoveredAt: new Date()
          };
          await video.save();

          console.log(`✅ Video recuperado exitosamente!`);
        } else {
          console.log(`⚠️  Video no disponible. Estado: ${videoResult.status}`);

          // Actualizar metadata con el estado
          video.metadata = {
            ...video.metadata,
            recoveryAttempted: true,
            recoveryAttemptedAt: new Date(),
            soraStatus: videoResult.status
          };
          await video.save();
        }

      } catch (error) {
        console.error(`❌ Error procesando video ${video._id}:`, error.message);

        // Actualizar metadata con el error
        video.metadata = {
          ...video.metadata,
          recoveryError: error.message,
          recoveryErrorAt: new Date()
        };
        await video.save();
      }

      // Pequeña pausa entre videos para evitar rate limits
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log(`\n${'='.repeat(80)}`);
    console.log(`\n🎉 Proceso completado!`);
    console.log(`📊 Total de videos procesados: ${completedVideos.length}`);

  } catch (error) {
    console.error('❌ Error en recoverVideos:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\n✅ Conexión a MongoDB cerrada');
  }
}

// Ejecutar el script
recoverVideos();
