# Sora Scheduler - Sistema de Créditos + Referidos 🎬

> **MicroSaaS para generación y programación automática de videos con IA**

Sistema completamente renovado: de suscripciones mensuales a **créditos por paquete** con **programa de referidos**.

---

## 🎯 Cambios Principales

### ❌ Eliminado
- Sistema de suscripciones mensuales (Free/Pro/Premium)
- Renovación automática de créditos
- Modelo `Subscription`

### ✅ Nuevo
- **Paquetes de créditos** (compra única, sin expiración)
- **Programa de referidos** (gana +5 créditos por invitado)
- Stripe checkout simplificado (one-time payments)
- Registro con código de referido

---

## 💳 Paquetes de Créditos

| Paquete  | Créditos | Precio  | Descuento | $/crédito | Badge         |
|----------|----------|---------|-----------|-----------|---------------|
| Starter  | 10       | $10     | 0%        | $1.00     | -             |
| Basic    | 50       | $45     | 10%       | $0.90     | ⭐ Popular     |
| Pro      | 100      | $80     | 20%       | $0.80     | -             |
| Business | 250      | $187.50 | 25%       | $0.75     | 💼 Best Value |

**Características:**
- ♾️ Créditos nunca expiran
- 🎬 1 crédito = 1 video generado
- 📦 Compra única (no renovación)

---

## 🎁 Sistema de Referidos

### ¿Cómo funciona?

1. **Obtienes tu código único:** `JOHN-A7F3X2`
2. **Compartes tu link:** `https://app.com/register?ref=JOHN-A7F3X2`
3. **Tu amigo se registra:** Recibe **10 créditos gratis** (5 base + 5 bonus)
4. **Tú recibes recompensa:** **+5 créditos** inmediatamente

### Beneficios
- 🎯 Sin límites de referidos
- ⚡ Créditos instantáneos
- 🔗 Fácil de compartir (WhatsApp, Twitter, Email)

---

## 🏗️ Arquitectura Técnica

### Modelos Nuevos

**CreditPackage**
```javascript
{
  name: "Starter",
  credits: 10,
  price: 10.00,
  stripePriceId: "price_xxx",
  badge: "Popular" | "Best Value" | null,
  active: true,
  order: 1
}
```

**Purchase**
```javascript
{
  userId: ObjectId,
  type: "credits" | "storage",
  credits: 50,
  amount: 45.00,
  stripePaymentId: "pi_xxx",
  status: "completed"
}
```

**Referral**
```javascript
{
  referrer: ObjectId,  // Quien invitó
  referred: ObjectId,  // Quien se registró
  bonusAwarded: true
}
```

### User Model (actualizado)
```javascript
{
  email: String,
  password: String,
  referralCode: String,      // ← Nuevo
  referredBy: ObjectId,      // ← Nuevo
  ...
}
```

---

## 🚀 Quick Start

### 1. Instalar Dependencias
```bash
npm install
```

### 2. Variables de Entorno
```bash
cp .env.example .env
```

Actualizar:
```env
MONGODB_URI=mongodb://localhost:27017/sora-scheduler
JWT_SECRET=your-secret-key
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
CLIENT_URL=http://localhost:5173
```

### 3. Seed Paquetes
```bash
node server/scripts/seedPackages.js
```

Actualiza los `stripePriceId` en MongoDB con tus Price IDs reales de Stripe.

### 4. Desarrollo
```bash
# Terminal 1: Backend
npm run dev

# Terminal 2: Frontend
npm run dev:client
```

### 5. Abrir App
```
http://localhost:5173
```

---

## 📡 API Endpoints

### Nuevos Endpoints

**Billing**
```
GET  /api/billing/packages       # Listar paquetes activos
POST /api/billing/checkout       # Crear Stripe checkout
POST /api/billing/webhook        # Webhook de Stripe
```

**Referrals**
```
GET  /api/referrals/me          # Mis stats de referidos
POST /api/referrals/validate    # Validar código (público)
GET  /api/referrals/list        # Mis referidos
```

**Models (AI)**
```
GET  /api/models/active         # Modelos IA disponibles
```

---

## 🎨 Frontend Components

### Nuevos Componentes

**`<Referrals />`**
- Vista de código de referido
- Stats (invitados, créditos ganados)
- Botones para compartir (WhatsApp, Twitter)
- Lista de referidos

**`<Billing />`** (reescrito)
- Grid de paquetes de créditos
- Badges (Popular, Best Value)
- Checkout con Stripe
- CTA de referidos

**`<Register />`** (actualizado)
- Detecta `?ref=CODE` en URL
- Muestra banner de invitación
- Envía código al registrarse

---

## 🔧 Configuración Stripe

### 1. Crear Productos

En Stripe Dashboard → Products:

1. **Starter Pack** - $10 (10 credits)
2. **Basic Pack** - $45 (50 credits)
3. **Pro Pack** - $80 (100 credits)
4. **Business Pack** - $187.50 (250 credits)

Tipo: **One-time payment**

### 2. Webhook

URL: `https://tu-dominio.com/api/billing/webhook`

Eventos:
- `checkout.session.completed`
- `payment_intent.succeeded`
- `payment_intent.payment_failed`

### 3. Testing

Tarjeta de prueba: `4242 4242 4242 4242`

---

## 🐳 Deploy

Ver guía completa en [`DEPLOYMENT.md`](./DEPLOYMENT.md)

**Resumen:**
```bash
# 1. Deploy a Fly.io
fly launch --no-deploy
fly secrets set MONGODB_URI=xxx STRIPE_SECRET_KEY=xxx ...
fly deploy

# 2. Seed packages
fly ssh console
node server/scripts/seedPackages.js

# 3. Actualizar stripePriceId en MongoDB
```

---

## 🧪 Testing

### Test de Referidos
```bash
# 1. Registrar usuario 1
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user1@test.com","password":"12345678"}'

# 2. Obtener código de referido
curl http://localhost:3000/api/referrals/me \
  -H "Cookie: token=xxx"

# 3. Registrar usuario 2 con código
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user2@test.com","password":"12345678","ref":"USER1-ABC123"}'

# 4. Verificar créditos
# User 1: debe tener 15 créditos (10 base + 5 referral)
# User 2: debe tener 10 créditos (base signup)
```

### Test de Compra
```bash
# 1. Crear checkout
curl -X POST http://localhost:3000/api/billing/checkout \
  -H "Content-Type: application/json" \
  -H "Cookie: token=xxx" \
  -d '{"packageId":"<package_id>"}'

# 2. Simular webhook (Stripe CLI)
stripe trigger checkout.session.completed
```

---

## 📊 Database Schema

### Colecciones Nuevas
- `creditpackages` - Paquetes disponibles
- `purchases` - Historial de compras
- `referrals` - Relaciones de referidos

### Colecciones Eliminadas
- `subscriptions` ❌

### Colecciones Actualizadas
- `users` - Agregados campos `referralCode`, `referredBy`
- `credits` - Ya existía, sin cambios

---

## 🛠️ Stack Tecnológico

**Backend:**
- Express.js + MongoDB + Mongoose
- Stripe SDK (one-time payments)
- JWT auth
- Agenda.js (jobs)

**Frontend:**
- Preact + Vite
- Tailwind CSS
- Zustand (state)

**Deployment:**
- Fly.io (monolith)
- MongoDB Atlas
- Tigris Storage
- Stripe Production

---

## 📝 Scripts NPM

```json
{
  "dev": "nodemon server/app.js",
  "dev:client": "vite",
  "build": "vite build",
  "start": "NODE_ENV=production node server/app.js",
  "seed": "node server/scripts/seedPackages.js"
}
```

---

## 🎯 Roadmap

- [ ] Panel admin para gestionar paquetes
- [ ] Analytics de referidos (dashboard)
- [ ] Webhooks para notificar al referidor vía email
- [ ] Cupones de descuento
- [ ] Programa de afiliados (comisiones en $)

---

## 🤝 Contribuir

1. Fork el proyecto
2. Crear branch: `git checkout -b feature/nueva-funcionalidad`
3. Commit: `git commit -m "feat: agregar X"`
4. Push: `git push origin feature/nueva-funcionalidad`
5. Abrir Pull Request

---

## 📄 Licencia

MIT License - ver [LICENSE](LICENSE)

---

## 📞 Soporte

- **Issues:** https://github.com/tu-repo/issues
- **Docs:** [DEPLOYMENT.md](DEPLOYMENT.md)
- **Email:** soporte@sorapp.com

---

✨ **¡Sistema de créditos + referidos implementado exitosamente!**

**Cambios totales:**
- 17 archivos nuevos
- 12 archivos modificados
- 1 archivo eliminado
- Sistema completamente funcional
