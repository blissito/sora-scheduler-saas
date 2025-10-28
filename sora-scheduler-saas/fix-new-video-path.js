import mongoose from 'mongoose';
import { S3Client, CopyObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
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

async function fixNewVideoPath() {
  try {
    console.log('🔧 Corrigiendo ruta del nuevo video...\n');

    // Conectar a MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ MongoDB conectado');

    // Buscar el último video generado
    const VideoGeneration = mongoose.model('VideoGeneration', new mongoose.Schema({}, { strict: false }));
    const latestVideo = await VideoGeneration.findOne({ status: 'completed' }).sort({ completedAt: -1 });

    if (!latestVideo) {
      console.log('❌ No se encontró ningún video completado');
      return;
    }

    console.log(`\n📹 Video encontrado: ${latestVideo._id}`);
    console.log(`   S3 Key actual: ${latestVideo.s3Key}`);
    console.log(`   URL actual: ${latestVideo.videoUrl}`);

    // Si ya tiene la ruta correcta, no hacer nada
    if (latestVideo.s3Key && latestVideo.s3Key.startsWith('sora-videos/')) {
      console.log('\n✅ El video ya tiene la ruta correcta');
      await mongoose.disconnect();
      return;
    }

    // Si tiene la ruta incorrecta, corregirla
    if (latestVideo.s3Key && latestVideo.s3Key.startsWith('videos/')) {
      const oldKey = latestVideo.s3Key;
      const newKey = oldKey.replace('videos/', 'sora-videos/');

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
      latestVideo.s3Key = newKey;
      latestVideo.videoUrl = newUrl;
      await latestVideo.save();

      console.log(`\n✅ Base de datos actualizada`);
      console.log(`   Nueva URL: ${newUrl}`);

      // También actualizar el ScheduledVideo si existe
      const ScheduledVideo = mongoose.model('ScheduledVideo', new mongoose.Schema({}, { strict: false }));
      const scheduledVideo = await ScheduledVideo.findById(latestVideo.scheduledVideoId);

      if (scheduledVideo) {
        scheduledVideo.videoUrl = newUrl;
        await scheduledVideo.save();
        console.log('✅ ScheduledVideo actualizado');
      }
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

fixNewVideoPath();
