import mongoose from 'mongoose';
import { S3Client, CopyObjectCommand, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';

dotenv.config();

const s3Client = new S3Client({
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

const VIDEO_ID = '690149a4654dbc67d63e18fc';

async function moveVideoToCorrectPath() {
  try {
    console.log('🔧 Moviendo video a la ruta correcta...\n');

    // Conectar a MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ MongoDB conectado');

    // Buscar el video
    const VideoGeneration = mongoose.model('VideoGeneration', new mongoose.Schema({}, { strict: false }));
    const video = await VideoGeneration.findById(VIDEO_ID);

    if (!video) {
      console.log('❌ Video no encontrado');
      return;
    }

    console.log(`\n📹 Video encontrado: ${video._id}`);
    console.log(`   S3 Key actual: ${video.s3Key}`);
    console.log(`   URL actual: ${video.videoUrl}`);

    const oldKey = video.s3Key;
    const newKey = oldKey.replace('videos/', 'sora-videos/');

    // Verificar que el archivo existe
    try {
      const headCommand = new HeadObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: oldKey
      });
      await s3Client.send(headCommand);
      console.log('✅ Archivo encontrado en S3');
    } catch (error) {
      console.log('❌ Archivo no encontrado en S3:', oldKey);
      console.log('   Intentando con el bucket prefijado...');

      // Tal vez el archivo está con el endpoint en la URL
      const videoUrl = video.videoUrl;
      console.log('   URL del video:', videoUrl);

      // El video ya existe, solo necesitamos actualizar la BD
      const newUrl = videoUrl.replace('videos/', 'sora-videos/');
      video.s3Key = newKey;
      video.videoUrl = newUrl;
      await video.save();

      console.log(`\n✅ Base de datos actualizada (solo URL)`);
      console.log(`   Nueva URL: ${newUrl}`);

      await mongoose.disconnect();
      return;
    }

    console.log(`\n☁️ Copiando de: ${oldKey}`);
    console.log(`   A: ${newKey}`);

    // Copiar el archivo en S3
    const copyCommand = new CopyObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      CopySource: `${process.env.AWS_BUCKET_NAME}/${oldKey}`,
      Key: newKey,
      ContentType: 'video/mp4',
      ACL: 'public-read'
    });

    await s3Client.send(copyCommand);
    console.log('✅ Archivo copiado');

    // Eliminar el archivo viejo
    const deleteCommand = new DeleteObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: oldKey
    });

    await s3Client.send(deleteCommand);
    console.log('✅ Archivo viejo eliminado');

    // Actualizar la base de datos
    const newUrl = `${process.env.S3_PUBLIC_ENDPOINT}/${newKey}`;
    video.s3Key = newKey;
    video.videoUrl = newUrl;
    await video.save();

    console.log(`\n✅ Base de datos actualizada`);
    console.log(`   Nueva URL: ${newUrl}`);

    // También actualizar el ScheduledVideo si existe
    const ScheduledVideo = mongoose.model('ScheduledVideo', new mongoose.Schema({}, { strict: false }));
    const scheduledVideo = await ScheduledVideo.findById(video.scheduledVideoId);

    if (scheduledVideo) {
      scheduledVideo.videoUrl = newUrl;
      await scheduledVideo.save();
      console.log('✅ ScheduledVideo actualizado');
    }

    console.log('\n🎉 ¡Corrección completada!');

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
  } finally {
    await mongoose.disconnect();
    console.log('\n✅ Desconectado de MongoDB');
  }
}

moveVideoToCorrectPath();
