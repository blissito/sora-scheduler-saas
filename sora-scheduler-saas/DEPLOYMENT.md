# Deployment Guide - Sora Scheduler SaaS

Guía completa para desplegar Sora Scheduler en Fly.io con el nuevo sistema de créditos y referidos.

## 📋 Requisitos Previos

1. **Fly.io CLI** instalado: `brew install flyctl` (macOS)
2. **Cuenta Fly.io**: https://fly.io/app/sign-up
3. **MongoDB Atlas**: Base de datos MongoDB en la nube
4. **Cuenta Stripe**: Para procesar pagos
5. **Google Cloud**: Para OAuth de YouTube
6. **Tigris Storage**: Para almacenar videos

---

## 🚀 Paso 1: Configurar Stripe

### 1.1 Crear Productos en Stripe Dashboard

1. Ir a https://dashboard.stripe.com/products
2. Crear 4 productos (uno por paquete):

**Starter**
- Nombre: "Starter Pack - 10 Credits"
- Precio: $10 USD
- Tipo: One-time payment
- Copiar `price_xxx` ID

**Basic**
- Nombre: "Basic Pack - 50 Credits"
- Precio: $45 USD
- Tipo: One-time payment
- Copiar `price_xxx` ID

**Pro**
- Nombre: "Pro Pack - 100 Credits"
- Precio: $80 USD
- Tipo: One-time payment
- Copiar `price_xxx` ID

**Business**
- Nombre: "Business Pack - 250 Credits"
- Precio: $187.50 USD
- Tipo: One-time payment
- Copiar `price_xxx` ID

### 1.2 Configurar Webhook (Después del Deploy)

1. Ir a https://dashboard.stripe.com/webhooks
2. Click "Add endpoint"
3. URL: `https://sora-scheduler.fly.dev/api/billing/webhook`
4. Seleccionar eventos:
   - `checkout.session.completed`
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
5. Copiar **Signing secret** (comienza con `whsec_`)

---

## 🚀 Paso 2: Deploy a Fly.io

### 2.1 Login a Fly.io

```bash
fly auth login
```

### 2.2 Lanzar App (Primera Vez)

```bash
cd sora-scheduler-saas
fly launch --no-deploy
```

Responder:
- App name: `sora-scheduler` (o el que prefieras)
- Region: `mia` (Miami) o la más cercana
- Setup Postgres: **No**
- Deploy now: **No**

### 2.3 Configurar Secrets

```bash
fly secrets set \
  MONGODB_URI="mongodb+srv://user:pass@cluster.mongodb.net/sora?retryWrites=true&w=majority" \
  JWT_SECRET="tu-jwt-secret-muy-seguro-aqui" \
  ENCRYPTION_KEY="tu-encryption-key-32-caracteres" \
  STRIPE_SECRET_KEY="sk_live_xxxxxxxxxxxxxxxx" \
  STRIPE_WEBHOOK_SECRET="whsec_xxxxxxxxxxxxxxxx" \
  TIGRIS_ACCESS_KEY_ID="tu-tigris-access-key" \
  TIGRIS_SECRET_ACCESS_KEY="tu-tigris-secret-key" \
  TIGRIS_BUCKET_NAME="sora-videos" \
  TIGRIS_ENDPOINT="https://fly.storage.tigris.dev" \
  TIGRIS_REGION="auto" \
  GOOGLE_CLIENT_ID="tu-google-client-id.apps.googleusercontent.com" \
  GOOGLE_CLIENT_SECRET="tu-google-client-secret" \
  GOOGLE_REDIRECT_URI="https://sora-scheduler.fly.dev/api/channels/oauth/callback" \
  OPENAI_API_KEY="sk-xxxxxxxxxxxxxxxx" \
  CLIENT_URL="https://sora-scheduler.fly.dev"
```

**Importante:**
- Usar valores de **producción** de Stripe (no test keys)
- `GOOGLE_REDIRECT_URI` debe coincidir con la URL configurada en Google Cloud Console
- `CLIENT_URL` es la URL de tu app en Fly.io

### 2.4 Desplegar

```bash
fly deploy
```

Esto:
1. Construye la imagen Docker
2. Instala dependencias
3. Compila el frontend con Vite
4. Sube a Fly.io
5. Inicia la app

### 2.5 Verificar Deployment

```bash
fly status
fly logs
```

Abrir en navegador:
```bash
fly open
```

---

## 🌱 Paso 3: Seed de Paquetes

### 3.1 Conectar via SSH

```bash
fly ssh console
```

### 3.2 Ejecutar Script de Seed

```bash
node server/scripts/seedPackages.js
```

Esto creará los 4 paquetes en MongoDB con stripePriceId placeholder.

### 3.3 Actualizar Price IDs

Opción A: Via MongoDB Compass o Atlas UI
```javascript
// Actualizar cada paquete con su Price ID real de Stripe
db.creditpackages.updateOne(
  { name: "Starter" },
  { $set: { stripePriceId: "price_xxxSTARTER" } }
);

db.creditpackages.updateOne(
  { name: "Basic" },
  { $set: { stripePriceId: "price_xxxBASIC" } }
);

db.creditpackages.updateOne(
  { name: "Pro" },
  { $set: { stripePriceId: "price_xxxPRO" } }
);

db.creditpackages.updateOne(
  { name: "Business" },
  { $set: { stripePriceId: "price_xxxBUSINESS" } }
);
```

Opción B: Via Fly.io SSH Console
```bash
fly ssh console
node
> const mongoose = require('mongoose');
> await mongoose.connect(process.env.MONGODB_URI);
> const CreditPackage = mongoose.model('CreditPackage', require('./server/models/CreditPackage.js').schema);
> await CreditPackage.updateOne({name:'Starter'}, {stripePriceId:'price_xxx'});
> exit
```

---

## 🔍 Paso 4: Testing

### 4.1 Verificar Health Check

```bash
curl https://sora-scheduler.fly.dev/health
```

Debe retornar:
```json
{"status":"ok","timestamp":"2025-01-..."}
```

### 4.2 Probar Registro con Referido

1. Registrar usuario A: `user1@test.com`
2. Obtener código de referido: `/referrals`
3. Compartir link: `https://sora-scheduler.fly.dev/register?ref=USER1-ABC123`
4. Registrar usuario B con ese link
5. Verificar que ambos recibieron créditos

### 4.3 Probar Compra de Créditos

1. Ir a `/billing`
2. Seleccionar paquete
3. Completar checkout de Stripe (usar tarjeta de prueba: `4242 4242 4242 4242`)
4. Verificar que créditos se agregaron

---

## 🛠️ Comandos Útiles

### Ver Logs en Tiempo Real
```bash
fly logs
```

### Escalar Máquinas
```bash
fly scale count 2  # 2 instancias
fly scale vm shared-cpu-1x  # Cambiar tipo de VM
```

### Actualizar Secrets
```bash
fly secrets set STRIPE_SECRET_KEY="nuevo_valor"
```

### Reiniciar App
```bash
fly apps restart sora-scheduler
```

### SSH a la App
```bash
fly ssh console
```

### Ver Métricas
```bash
fly dashboard
```

---

## 🔒 Seguridad

### Variables de Entorno Críticas

**NUNCA commitear:**
- `.env`
- Secrets de Stripe
- JWT_SECRET
- API keys

**Verificar en `.gitignore`:**
```
.env
.env.local
.env.*.local
```

### Rotar Secrets

Si se compromete algún secret:
1. Generar nuevo secret en el servicio correspondiente
2. Actualizar en Fly.io: `fly secrets set KEY=new_value`
3. Reiniciar app: `fly apps restart`

---

## 📊 Monitoreo

### Logs de Stripe Webhooks

Verificar en Stripe Dashboard → Webhooks → Tu webhook:
- Estado de requests
- Payloads recibidos
- Errores de firma

### Logs de Fly.io

```bash
# Ver últimos 100 logs
fly logs --app sora-scheduler

# Filtrar por error
fly logs | grep ERROR

# Seguir logs en vivo
fly logs -f
```

---

## 🐛 Troubleshooting

### Error: "Webhook signature verification failed"

**Causa:** STRIPE_WEBHOOK_SECRET incorrecto

**Solución:**
1. Copiar signing secret desde Stripe Dashboard → Webhooks
2. Actualizar: `fly secrets set STRIPE_WEBHOOK_SECRET="whsec_xxx"`
3. Reiniciar: `fly apps restart`

### Error: "Package not found"

**Causa:** Paquetes no seeded o stripePriceId incorrecto

**Solución:**
```bash
fly ssh console
node server/scripts/seedPackages.js
# Luego actualizar Price IDs en MongoDB
```

### Error: "MongoServerError: Authentication failed"

**Causa:** MONGODB_URI incorrecto o IP no whitelisted

**Solución:**
1. Verificar connection string en MongoDB Atlas
2. Whitelist todas las IPs: `0.0.0.0/0` en Atlas Network Access

### Créditos no se agregan después de pago

**Causa:** Webhook no configurado o fallando

**Solución:**
1. Verificar webhook en Stripe Dashboard
2. Ver logs: `fly logs | grep webhook`
3. Verificar firma del webhook

---

## 📈 Siguiente Pasos

1. **Custom Domain:**
   ```bash
   fly certs add tudominio.com
   ```

2. **Backups Automáticos:**
   - Configurar backups en MongoDB Atlas
   - Exportar data crítica periódicamente

3. **Monitoring:**
   - Instalar Sentry para error tracking
   - Configurar alertas en Fly.io

4. **Escalar:**
   - Aumentar RAM si hay muchos usuarios
   - Activar auto-scaling: `fly autoscale set min=1 max=10`

---

## 📞 Soporte

- **Fly.io Docs:** https://fly.io/docs
- **Stripe Docs:** https://stripe.com/docs
- **MongoDB Atlas:** https://docs.atlas.mongodb.com

---

✅ **¡Deployment Completado!**

Tu app está corriendo en: https://sora-scheduler.fly.dev
