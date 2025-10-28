# AUDITORÍA: Generación de Videos - Sora Scheduler SaaS

**Fecha**: 28 de octubre de 2025
**Status**: Videos quedándose en "processing" y "generating" indefinidamente

---

## 🔴 PROBLEMA IDENTIFICADO

### Síntoma Principal
Los videos se quedan atascados en estados intermedios:
- Estado: `generating` → nunca completan
- Estado: `processing` → nunca progresan
- **NO se ejecuta el código del job `generateVideoJob`**

### Evidencia de la Base de Datos
```
Video ID: 69011e3c9dd52b51a9806e16
Status: generating
Age: 12+ minutos
Sora Job ID: No job ID (NULL)
Started: 13:49:16
```

**Conclusión**: El job NUNCA se ejecutó realmente, aunque el log dice "🎬 Triggered immediate video generation job"

---

## 🔍 ANÁLISIS DE LA ARQUITECTURA ACTUAL

### 1. Flujo de Generación Inmediata (Actual)

#### Ubicación: `server/routes/videos.js:104-124`

```javascript
// If immediate generation, execute directly (no Agenda.js for immediate to avoid lock issues)
if (!scheduleFor) {
  console.log(`🎬 Starting immediate video generation for ${scheduledVideo._id}`);

  // Execute directly in background - don't wait for completion
  import('../jobs/generateVideo.js').then(({ generateVideoJob }) => {
    // Create a fake job object that matches Agenda's job structure
    const fakeJob = {
      attrs: {
        data: {
          scheduledVideoId: scheduledVideo._id.toString()
        }
      }
    };

    // Execute the job function directly
    generateVideoJob(fakeJob).catch(err => {
      console.error('❌ Background generation error:', err);
    });
  });
}
```

### ⚠️ PROBLEMAS CRÍTICOS CON ESTE ENFOQUE:

#### 1. **Ejecución No Garantizada**
- El `import()` dinámico es asíncrono
- El handler responde INMEDIATAMENTE sin esperar
- Si el proceso se reinicia (nodemon), el job se PIERDE
- **NO hay persistencia del job**

#### 2. **Sin Recuperación de Errores**
- Si el job falla, no se reintenta
- El error solo se loguea, pero nadie lo ve
- Los créditos ya fueron deducidos (línea 48)

#### 3. **Restart de Nodemon**
- Los logs muestran muchos reinicios de nodemon
- Cada reinicio **CANCELA** cualquier job en ejecución
- El video queda en estado "generating" pero el job murió

#### 4. **No Compatible con Producción**
- En producción con múltiples instancias, esto es caótico
- No hay coordinación entre workers
- Agenda.js está configurado pero NO se usa para immediate jobs

---

## 🎯 ROOT CAUSE

### El Código INTENTA ejecutar el job pero...

1. **El dynamic import se ejecuta** → console.log aparece
2. **El proceso se reinicia** (nodemon detecta cambios)
3. **El job se CANCELA antes de llegar a `soraService.generateVideo()`**
4. **El VideoGeneration queda en "generating"** sin Sora Job ID
5. **ScheduledVideo queda en "processing"**
6. **Los créditos ya fueron deducidos**

### Logs de Evidencia:
```
[0] 🎬 Triggered immediate video generation job for 690103e2cd3c5762886ae7dc
[0] [32m[nodemon] restarting due to changes...[39m
```

**EL JOB SE PERDIÓ EN EL RESTART**

---

## 📊 ANÁLISIS DE LA ARQUITECTURA ACTUAL

### Configuración de Agenda.js
**Ubicación**: `server/config/agenda.js`

```javascript
agenda = new Agenda({
  mongo: mongoose.connection,
  processEvery: '10 seconds',
  maxConcurrency: 5,
  defaultConcurrency: 2,
  defaultLockLifetime: 600000, // 10 minutes
});

agenda.define('generate_video', {
  priority: 'high',
  concurrency: 2,
  lockLifetime: 600000
}, generateVideoJob);
```

**✅ Agenda.js está BIEN configurado**
**❌ Pero NO se usa para immediate jobs**

### Flujo del Job (cuando SÍ se ejecuta)
**Ubicación**: `server/jobs/generateVideo.js`

```javascript
export async function generateVideoJob(job) {
  // 1. Validate S3
  // 2. Validate quotas
  // 3. ✅ Deduct credits BEFORE API call (buena práctica)
  // 4. Call Sora API
  // 5. Poll for completion (max 10 min)
  // 6. Download video
  // 7. Upload to S3
  // 8. Schedule YouTube upload
}
```

**✅ El job en sí está bien diseñado**
**❌ Problema: nunca llega a ejecutarse**

---

## 🏗️ EVALUACIÓN DE LA ARQUITECTURA

### ❌ PROBLEMAS

1. **Hybrid Approach No Funciona**
   - Scheduled → Agenda.js (bueno)
   - Immediate → Dynamic import (malo)
   - Debería ser TODO con Agenda.js

2. **Falta de Visibilidad**
   - No hay logs en el job execution
   - No se ve dónde falla
   - El catch está pero no se ejecuta

3. **No Hay Monitoring**
   - Videos pueden quedarse stuck forever
   - No hay cleanup job
   - No hay health checks

4. **Manejo de Errores Incompleto**
   - El refund existe (bueno)
   - Pero si el job nunca se ejecuta, no hay refund

### ✅ COSAS BUENAS

1. **Deducción de Créditos Anticipada**
   - Línea 48: deducir ANTES de llamar API
   - Evita fraude / race conditions

2. **Refund Automático**
   - Línea 188-208: refund si falla
   - Maneja casos edge

3. **Validaciones Múltiples**
   - S3 access check
   - Quota check
   - Credit check

4. **Separation of Concerns**
   - Services bien separados
   - Models limpios
   - Jobs definidos correctamente

---

## 🔧 PROBLEMA TÉCNICO ADICIONAL

### OpenAI SDK - Sora API

**Ubicación**: `server/services/sora.service.js:32-36`

```javascript
const videosAPI = openai.beta?.videos || openai.videos;

if (!videosAPI) {
  throw new Error('Sora 2 API not available in this OpenAI SDK version.');
}
```

**⚠️ La API de Sora NO está disponible en el SDK actual**

### Error Real del Video:
```
Error: Sora API not available in SDK. Waiting for API access.
```

**Esto significa que INCLUSO SI el job se ejecutara:**
- Fallaría en la línea 38 al intentar llamar `videosAPI.create()`
- El video se marcaría como "failed"
- Los créditos se reembolsarían

---

## 💡 RECOMENDACIONES

### 1. 🔥 CRÍTICO: Usar Agenda.js para TODO

**Cambiar `server/routes/videos.js:104-124`:**

```javascript
// ANTES (malo):
import('../jobs/generateVideo.js').then(({ generateVideoJob }) => {
  // ...
});

// DESPUÉS (bueno):
const agenda = getAgenda();
await agenda.now('generate_video', {
  scheduledVideoId: scheduledVideo._id.toString()
});
```

**Beneficios:**
- ✅ Persistencia del job en MongoDB
- ✅ Recuperación tras reinicios
- ✅ Reintentos automáticos
- ✅ Monitoreo centralizado

### 2. Agregar Job de Cleanup

```javascript
agenda.define('cleanup_stuck_videos', async (job) => {
  const stuckVideos = await VideoGeneration.find({
    status: { $in: ['generating', 'processing'] },
    startedAt: { $lt: new Date(Date.now() - 15 * 60 * 1000) }
  });

  for (const video of stuckVideos) {
    // Mark as failed, refund credits
    await handleStuckVideo(video);
  }
});

agenda.every('5 minutes', 'cleanup_stuck_videos');
```

### 3. Mejorar Logging

```javascript
// En generateVideoJob, agregar más logs:
console.log(`[${videoGeneration._id}] 🎬 Starting video generation`);
console.log(`[${videoGeneration._id}] 🔍 Validating S3 access...`);
console.log(`[${videoGeneration._id}] 💳 Deducting ${deductedAmount} credits...`);
console.log(`[${videoGeneration._id}] 🤖 Calling Sora API...`);
// etc...
```

### 4. Implementar Sora API Correctamente

**Opción A**: Mock para desarrollo
```javascript
if (process.env.NODE_ENV === 'development' && !videosAPI) {
  // Use mock API
  return mockSoraService.generateVideo(prompt, options);
}
```

**Opción B**: Usar API real cuando esté disponible
```javascript
// Upgrade OpenAI SDK
npm install openai@latest

// Check if organization has Sora access
// https://platform.openai.com/settings
```

### 5. Actualizar Cálculo de Créditos

**Ubicación**: `server/config/ai-models.js:12-16`

```javascript
// ANTES:
{ seconds: 5, credits: 1, label: '5 segundos' }

// DESPUÉS (según tu solicitud):
{ seconds: 4, credits: 1, label: '4 segundos', description: 'Clips muy cortos' }
```

**Ya está correcto en el código actual** ✅

### 6. Health Check Endpoint

```javascript
router.get('/health/video-generation', async (req, res) => {
  const stuckCount = await VideoGeneration.countDocuments({
    status: { $in: ['generating', 'processing'] },
    startedAt: { $lt: new Date(Date.now() - 15 * 60 * 1000) }
  });

  const queueSize = await agenda.jobs({ name: 'generate_video', nextRunAt: { $exists: true } });

  res.json({
    healthy: stuckCount === 0,
    stuckVideos: stuckCount,
    queueSize: queueSize.length
  });
});
```

---

## 📋 PLAN DE ACCIÓN INMEDIATO

### Prioridad 1 (URGENTE)
1. ✅ **Cambiar immediate execution a usar Agenda.js**
2. ✅ **Agregar job de cleanup para videos stuck**
3. ✅ **Mejorar logging en generateVideoJob**

### Prioridad 2 (IMPORTANTE)
4. **Implementar mock de Sora API para desarrollo**
5. **Agregar health check endpoint**
6. **Configurar reintentos en Agenda**

### Prioridad 3 (MEJORAS)
7. **Dashboard de monitoreo de jobs**
8. **Alertas cuando videos se atascan**
9. **Metrics y analytics**

---

## 🎓 LECCIONES APRENDIDAS

### Sobre Arquitectura de Jobs

1. **NUNCA mezclar**  fire-and-forget con job queues
2. **SIEMPRE usar** un sistema de jobs persistente (Agenda, Bull, etc.)
3. **NUNCA confiar** en que un proceso async complete antes de restart

### Sobre Manejo de Pagos/Créditos

1. ✅ **Deduct BEFORE** calling external API (correcto)
2. ✅ **Refund on failure** (correcto)
3. ❌ **Falta**: refund on timeout/stuck

### Sobre Producción

1. **Development != Production**
   - Nodemon no se usa en prod
   - Pero el pattern actual fallaría igual con PM2/Docker restarts

2. **Observability es crítica**
   - Logs estructurados
   - Metrics
   - Alerting

---

## 📊 MÉTRICAS ACTUALES

### De la Base de Datos:
- **Videos stuck**: 1 (en generating por 12+ min)
- **Jobs en Agenda**: 0 (porque no se usan para immediate)
- **Tasa de éxito**: 0% (todos fallan por API no disponible + restart issues)

### Recomendado Monitorear:
- Time to completion (p50, p95, p99)
- Failure rate
- Stuck videos count
- Queue depth
- Credit refund rate

---

## ✅ CONCLUSIÓN

### ¿Es la arquitectura óptima?

**NO** - La arquitectura actual tiene un flaw crítico:
- Mezcla fire-and-forget con job queue
- No funciona con restarts (development ni production)
- Videos se quedan stuck sin recuperación

### ¿Cómo arreglarlo?

**Simple**: Usar Agenda.js para TODO
- Cambiar 10 líneas de código
- Agregar job de cleanup
- Mejorar logs

### ¿El resto del código?

**BUENO** - Una vez arreglado el job execution:
- Services bien diseñados
- Manejo de créditos correcto
- Error handling robusto
- Separation of concerns

---

## 🚀 SIGUIENTE PASO

¿Quieres que implemente las correcciones?

1. ✅ Cambiar immediate execution a Agenda.js
2. ✅ Agregar cleanup job
3. ✅ Mejorar logging
4. ✅ Implementar mock de Sora API

Di "sí" y lo implemento ahora.
