import dotenv from 'dotenv';

dotenv.config();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_API_BASE = 'https://api.openai.com/v1';

async function testSoraAccess() {
  try {
    console.log('🔍 Verificando acceso a Sora 2 API usando fetch...\n');
    console.log('API Key:', OPENAI_API_KEY.substring(0, 20) + '...\n');

    // Intentar crear un video de prueba muy corto
    console.log('🧪 Intentando crear un video de prueba con Sora 2...');
    console.log('   Endpoint: POST /v1/videos');
    console.log('   Modelo: sora-2');
    console.log('   Duración: 4 segundos');
    console.log('   Tamaño: 1024x1024');
    console.log('   Prompt: "A simple red ball"\n');

    const response = await fetch(`${OPENAI_API_BASE}/videos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'OpenAI-Beta': 'videos=v1'
      },
      body: JSON.stringify({
        model: 'sora-2',
        prompt: 'A simple red ball',
        size: '720x1280',  // Supported resolution
        seconds: '4'
      })
    });

    console.log('📡 Response Status:', response.status, response.statusText);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.log('\n❌ Error Response:', JSON.stringify(errorData, null, 2));
      throw new Error(errorData.error?.message || `HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

    console.log('\n✅✅✅ ¡ACCESO CONFIRMADO! Tu cuenta tiene acceso a Sora 2 ✅✅✅\n');
    console.log('📋 Job ID:', data.id);
    console.log('📊 Status:', data.status);
    console.log('📄 Full Response:', JSON.stringify(data, null, 2));
    console.log('\n🎉 Puedes proceder a generar videos reales!\n');

  } catch (error) {
    console.log('\n❌ Error al acceder a Sora 2:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Código:', error.code || 'N/A');
    console.log('Status:', error.status || 'N/A');
    console.log('Mensaje:', error.message);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    if (error.status === 404) {
      console.log('⚠️  DIAGNÓSTICO: Tu cuenta NO tiene acceso a Sora 2 todavía\n');
      console.log('📝 Pasos para obtener acceso:');
      console.log('   1. Visita: https://platform.openai.com/settings');
      console.log('   2. Verifica que tu organización esté en la whitelist de Sora 2');
      console.log('   3. Espera la aprobación de OpenAI (puede tomar días/semanas)\n');
    } else if (error.code === 'insufficient_quota') {
      console.log('💰 DIAGNÓSTICO: Tu cuenta NO tiene balance suficiente\n');
      console.log('💳 Solución:');
      console.log('   1. Visita: https://platform.openai.com/settings/organization/billing');
      console.log('   2. Agrega créditos a tu cuenta');
      console.log('   3. El costo es ~$0.30/segundo (~$1.50 por 5 segundos)\n');
    } else if (error.message?.includes('organization')) {
      console.log('🔒 DIAGNÓSTICO: Tu organización necesita ser verificada\n');
      console.log('✅ Solución:');
      console.log('   1. Visita: https://platform.openai.com/settings');
      console.log('   2. Completa el proceso de verificación de la organización');
      console.log('   3. Agrega información de pago\n');
    } else if (error.message?.includes('model')) {
      console.log('🤖 DIAGNÓSTICO: El modelo "sora-2" no está disponible\n');
      console.log('🔍 Posibles causas:');
      console.log('   - Sora 2 aún no está disponible públicamente');
      console.log('   - Tu cuenta no tiene acceso beta a Sora 2');
      console.log('   - El nombre del modelo cambió en la API\n');
    } else {
      console.log('❓ DIAGNÓSTICO: Error desconocido\n');
      console.log('📞 Contacta a soporte de OpenAI para más información\n');
    }

    console.log('🔗 Links útiles:');
    console.log('   Dashboard: https://platform.openai.com/');
    console.log('   Billing: https://platform.openai.com/settings/organization/billing');
    console.log('   Docs: https://platform.openai.com/docs/guides/video-generation\n');

    process.exit(1);
  }
}

testSoraAccess();
