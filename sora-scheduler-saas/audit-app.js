import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config({ path: './sora-scheduler-saas/.env' });

console.log('\n🔍 AUDITORÍA DE SORA SCHEDULER\n');
console.log('='.repeat(60));

// 1. Environment Variables
console.log('\n📋 Variables de Entorno:\n');
const requiredVars = [
  'MONGODB_URI',
  'JWT_SECRET',
  'OPENAI_API_KEY',
  'TIGRIS_ENDPOINT',
  'TIGRIS_BUCKET_NAME',
  'TIGRIS_ACCESS_KEY_ID',
  'TIGRIS_SECRET_ACCESS_KEY'
];

requiredVars.forEach(v => {
  const exists = !!process.env[v];
  const status = exists ? '✅' : '❌';
  const value = exists
    ? (v.includes('SECRET') || v.includes('KEY')
        ? '***'
        : process.env[v].substring(0, 30) + '...')
    : 'NO CONFIGURADA';
  console.log(`${status} ${v.padEnd(30)} ${value}`);
});

// 2. Database Connection
console.log('\n🗄️  Conexión a MongoDB:\n');
try {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Conexión exitosa a MongoDB');

  // Check collections
  const collections = await mongoose.connection.db.listCollections().toArray();
  console.log(`✅ ${collections.length} colecciones encontradas:`);
  collections.forEach(c => console.log(`   - ${c.name}`));

  // Check video generations
  const VideoGeneration = mongoose.model('VideoGeneration', new mongoose.Schema({}, { strict: false }));
  const videoCount = await VideoGeneration.countDocuments();
  console.log(`\n📹 Videos generados: ${videoCount}`);

  const completedCount = await VideoGeneration.countDocuments({ status: 'completed' });
  console.log(`✅ Videos completados: ${completedCount}`);

  const failedCount = await VideoGeneration.countDocuments({ status: 'failed' });
  console.log(`❌ Videos fallidos: ${failedCount}`);

  await mongoose.disconnect();
} catch (error) {
  console.log('❌ Error conectando a MongoDB:', error.message);
}

console.log('\n' + '='.repeat(60));
console.log('\n✅ Auditoría completada\n');
process.exit(0);
