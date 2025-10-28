import OpenAI from 'openai';
import dotenv from 'dotenv';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import mongoose from 'mongoose';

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
const USER_EMAIL = 'fixtergeek@gmail.com';

async function fixVideoAndDiagnose() {
  try {
    console.log('🔍 DIAGNÓSTICO COMPLETO DEL FLUJO DE VIDEO\n');
    console.log('='.repeat(80));

    // 1. Conectar a MongoDB
    console.log('\n📦 1. CONECTANDO A MONGODB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ MongoDB conectado');

    // 2. Verificar estado en OpenAI
    console.log('\n🤖 2. VERIFICANDO ESTADO EN OPENAI...');
    const video = await openai.videos.retrieve(VIDEO_JOB_ID);
    console.log(`   Status: ${video.status}`);
    console.log(`   Progress: ${video.progress}%`);
    console.log(`   Created: ${new Date(video.created_at * 1000).toLocaleString()}`);
    console.log(`   Completed: ${new Date(video.completed_at * 1000).toLocaleString()}`);
    console.log(`   Expires: ${new Date(video.expires_at * 1000).toLocaleString()}`);

    if (video.status !== 'completed') {
      throw new Error(`Video no está completado. Status: ${video.status}`);
    }

    // 3. Descargar el video
    console.log('\n⬇️  3. DESCARGANDO VIDEO...');
    const content = await openai.videos.downloadContent(VIDEO_JOB_ID);
    const arrayBuffer = await content.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    console.log(`✅ Video descargado: ${(buffer.length / 1024 / 1024).toFixed(2)} MB`);

    // 4. Verificar registros en la BD
    console.log('\n💾 4. VERIFICANDO REGISTROS EN LA BASE DE DATOS...');

    const VideoGeneration = mongoose.model('VideoGeneration', new mongoose.Schema({}, { strict: false }));
    const ScheduledVideo = mongoose.model('ScheduledVideo', new mongoose.Schema({}, { strict: false }));

    const videoGeneration = await VideoGeneration.findOne({ soraJobId: VIDEO_JOB_ID });
    const scheduledVideo = await ScheduledVideo.findById(SCHEDULED_VIDEO_ID);

    console.log('\n   📹 VideoGeneration:');
    if (videoGeneration) {
      console.log(`      ID: ${videoGeneration._id}`);
      console.log(`      Status: ${videoGeneration.status}`);
      console.log(`      Video URL: ${videoGeneration.videoUrl || 'NO TIENE'}`);
      console.log(`      S3 Key: ${videoGeneration.s3Key || 'NO TIENE'}`);
    } else {
      console.log('      ❌ NO ENCONTRADO');
    }

    console.log('\n   📝 ScheduledVideo:');
    if (scheduledVideo) {
      console.log(`      ID: ${scheduledVideo._id}`);
      console.log(`      Status: ${scheduledVideo.status}`);
      console.log(`      Video URL: ${scheduledVideo.videoUrl || 'NO TIENE'}`);
    } else {
      console.log('      ❌ NO ENCONTRADO');
    }

    // 5. Subir a S3 con la ruta correcta
    console.log('\n☁️  5. SUBIENDO A S3 CON LA RUTA CORRECTA...');
    const fileName = `sora-videos/${USER_EMAIL}/${videoGeneration._id}.mp4`;
    console.log(`   Ruta: ${fileName}`);

    const uploadParams = {
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: fileName,
      Body: buffer,
      ContentType: 'video/mp4',
      ACL: 'public-read'
    };

    await s3Client.send(new PutObjectCommand(uploadParams));
    const s3Url = `${process.env.S3_PUBLIC_ENDPOINT}/${fileName}`;
    console.log(`✅ Video subido a: ${s3Url}`);

    // 6. Actualizar registros en la BD
    console.log('\n💾 6. ACTUALIZANDO REGISTROS EN LA BASE DE DATOS...');

    if (videoGeneration) {
      videoGeneration.status = 'completed';
      videoGeneration.videoUrl = s3Url;
      videoGeneration.s3Key = fileName;
      videoGeneration.completedAt = new Date();
      videoGeneration.fileSizeBytes = buffer.length;
      await videoGeneration.save();
      console.log('✅ VideoGeneration actualizado');
    }

    if (scheduledVideo) {
      scheduledVideo.status = 'completed';
      scheduledVideo.videoUrl = s3Url;
      scheduledVideo.lastRunAt = new Date();
      await scheduledVideo.save();
      console.log('✅ ScheduledVideo actualizado');
    }

    // 7. Verificar los jobs de Agenda
    console.log('\n⚙️  7. VERIFICANDO AGENDA JOBS...');
    const AgendaJob = mongoose.model('agendaJobs', new mongoose.Schema({}, { strict: false }));
    const jobs = await AgendaJob.find({
      'data.scheduledVideoId': SCHEDULED_VIDEO_ID
    }).sort({ lastModifiedDate: -1 });

    console.log(`   Encontrados ${jobs.length} job(s)`);
    for (const job of jobs) {
      console.log(`\n   Job: ${job.name}`);
      console.log(`      Next Run: ${job.nextRunAt}`);
      console.log(`      Last Run: ${job.lastRunAt}`);
      console.log(`      Failed Count: ${job.failCount}`);
      console.log(`      Fail Reason: ${job.failReason || 'N/A'}`);
    }

    // 8. DIAGNÓSTICO: ¿Por qué el job no completó el flujo?
    console.log('\n🔍 8. DIAGNÓSTICO: ¿POR QUÉ EL JOB NO COMPLETÓ EL FLUJO?');
    console.log('='.repeat(80));

    if (jobs.length > 0) {
      const mainJob = jobs[0];

      if (mainJob.failReason) {
        console.log('❌ PROBLEMA ENCONTRADO:');
        console.log(`   El job falló con: "${mainJob.failReason}"`);

        if (mainJob.failReason.includes('sendMail')) {
          console.log('\n💡 CAUSA RAÍZ:');
          console.log('   El servicio de email (emailService) no está inicializado');
          console.log('   El job intenta enviar un email pero emailService es null');
          console.log('\n🔧 SOLUCIÓN:');
          console.log('   1. Verificar que SENDGRID_KEY esté configurado en .env');
          console.log('   2. Verificar que emailService se inicialice correctamente');
          console.log('   3. El job debe manejar el caso cuando emailService es null');
        }
      } else {
        console.log('⚠️  El job no tiene failReason pero tampoco completó el flujo');
        console.log('   Posible causa: El job se quedó en "processing" porque:');
        console.log('   - El polling nunca detectó que el video se completó');
        console.log('   - O el job fue interrumpido antes de completar');
      }
    }

    console.log('\n✅ 9. RESUMEN FINAL:');
    console.log('='.repeat(80));
    console.log(`📹 Video ID: ${VIDEO_JOB_ID}`);
    console.log(`☁️  S3 URL: ${s3Url}`);
    console.log(`📊 Tamaño: ${(buffer.length / 1024 / 1024).toFixed(2)} MB`);
    console.log(`⏱️  Duración: ${video.seconds}s`);
    console.log(`📐 Resolución: ${video.size}`);
    console.log(`✅ Estado en DB: CORREGIDO`);
    console.log('='.repeat(80));

  } catch (error) {
    console.error('\n❌ ERROR:', error.message);
    console.error(error);
  } finally {
    await mongoose.disconnect();
    console.log('\n✅ Desconectado de MongoDB');
  }
}

fixVideoAndDiagnose();
