# Sora Scheduler - MicroSaaS

AI-powered video generation and YouTube publishing platform using Sora2/Veo3.

## Features

✅ **Authentication System**
- User registration and login with JWT
- HTTP-only cookie authentication
- Password reset functionality

✅ **Subscription & Billing**
- 3 tier plans (Free, Pro, Premium)
- Credit-based system for video generations
- Storage quota management
- Stripe integration (ready for implementation)

✅ **YouTube Integration**
- OAuth2 channel connection
- Multi-channel management
- Automatic video publishing
- Custom metadata (title, description, tags, privacy)

✅ **Video Scheduling**
- One-time scheduling (specific date/time)
- Recurring scheduling (cron expressions)
- Queue-based processing with Agenda.js
- Priority-based job execution

✅ **Video Library (TikTok Studio Style)**
- Grid view with thumbnails
- Video player modal
- Filter by channel, status
- Delete videos to free up storage

✅ **Storage Management**
- Tigris S3 integration
- Real-time storage tracking
- Per-plan storage limits
- Purchase additional storage

✅ **Dashboard**
- Usage metrics (credits, storage)
- Recent videos
- Upcoming scheduled videos
- Quick actions

## Tech Stack

**Backend:**
- Express.js
- MongoDB + Mongoose
- Agenda.js (job scheduling)
- JWT authentication
- Stripe (payments)
- Tigris S3 (storage)
- YouTube Data API v3
- OpenAI Sora API

**Frontend:**
- Preact
- Tailwind CSS
- Zustand (state management)
- Vite (build tool)

## Setup Instructions

### 1. Prerequisites

- Node.js 18+ and npm
- MongoDB installed and running
- Stripe account (for payments)
- Tigris account (for S3 storage)
- Google Cloud project with YouTube Data API enabled
- OpenAI account with Sora API access

### 2. Clone and Install

```bash
cd sora-scheduler-saas
npm install
```

### 3. Environment Variables

Copy `.env.example` to `.env` and fill in all values:

```bash
cp .env.example .env
```

**Required variables:**
- `MONGODB_URI` - MongoDB connection string
- `JWT_SECRET` - Secret for JWT tokens (generate with `openssl rand -base64 32`)
- `STRIPE_SECRET_KEY` - Stripe secret key
- `TIGRIS_ACCESS_KEY_ID` - Tigris access key
- `TIGRIS_SECRET_ACCESS_KEY` - Tigris secret key
- `TIGRIS_BUCKET_NAME` - Tigris bucket name
- `GOOGLE_CLIENT_ID` - Google OAuth client ID
- `GOOGLE_CLIENT_SECRET` - Google OAuth client secret
- `OPENAI_API_KEY` - OpenAI API key with Sora access

### 4. Database Setup

Make sure MongoDB is running:

```bash
# macOS (with Homebrew)
brew services start mongodb-community

# Linux
sudo systemctl start mongod

# Or use MongoDB Atlas (cloud)
```

### 5. Run Development

```bash
# Start both backend and frontend
npm run dev

# Or run separately:
npm run server:dev  # Backend on port 3000
npm run client:dev  # Frontend on port 5173
```

### 6. Access the App

Open http://localhost:5173 in your browser.

## Project Structure

```
sora-scheduler-saas/
├── server/
│   ├── app.js              # Express app entry
│   ├── config/             # DB, S3, Agenda configs
│   ├── models/             # Mongoose schemas
│   ├── routes/             # API endpoints
│   ├── services/           # Business logic
│   ├── jobs/               # Agenda.js jobs
│   └── middleware/         # Auth, error handling
├── client/
│   ├── app.jsx             # Preact app root
│   ├── components/         # UI components
│   ├── hooks/              # Custom hooks
│   └── utils/              # API client, helpers
├── .env                    # Environment variables
├── package.json
└── README.md
```

## API Endpoints

### Auth
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user

### Users
- `GET /api/users/profile` - Get user profile with credits/storage

### Billing
- `GET /api/billing/plans` - Get available plans
- `POST /api/billing/checkout` - Create Stripe checkout
- `POST /api/billing/credits/purchase` - Buy extra credits
- `POST /api/billing/storage/purchase` - Buy extra storage

### Channels
- `GET /api/channels` - List connected YouTube channels
- `GET /api/channels/oauth/authorize` - Start OAuth flow
- `DELETE /api/channels/:id` - Disconnect channel

### Videos
- `GET /api/videos/scheduled` - List scheduled videos
- `POST /api/videos/scheduled` - Schedule new video
- `GET /api/videos/library` - Get video library
- `GET /api/videos/:id` - Get single video
- `DELETE /api/videos/:id` - Delete video

### Storage
- `GET /api/storage` - Get storage usage

### Notifications
- `GET /api/notifications` - Get notifications
- `PATCH /api/notifications/:id/read` - Mark as read
- `POST /api/notifications/read-all` - Mark all as read

## Plans & Pricing

| Plan | Price | Credits/month | Storage | Features |
|------|-------|---------------|---------|----------|
| Free | $0 | 5 | 5GB | Basic features |
| Pro | $29 | 50 | 50GB | Priority support, advanced scheduling |
| Premium | $99 | 200 | 200GB | API access, priority processing |

**Add-ons:**
- Extra credits: $1 per video
- Extra storage: $5 per 50GB

## Implementation Status

### ✅ Completed
- [x] Project structure and dependencies
- [x] MongoDB schemas
- [x] Authentication system (JWT)
- [x] User registration/login
- [x] Dashboard UI
- [x] Video Library UI (TikTok style)
- [x] Scheduler UI
- [x] Channels UI
- [x] Billing UI
- [x] Storage tracking
- [x] Agenda.js setup

### 🚧 To Implement
- [ ] Stripe webhook handlers
- [ ] YouTube OAuth2 flow
- [ ] Sora2 API integration
- [ ] Veo3 API integration
- [ ] S3 upload/download/delete
- [ ] Thumbnail generation (FFmpeg)
- [ ] Complete Agenda jobs (generation + upload)
- [ ] Email notifications
- [ ] In-app notifications UI
- [ ] Credit/storage quota enforcement
- [ ] Video processing pipeline

## Next Steps

1. **Set up Stripe webhooks** to handle subscription events
2. **Implement YouTube OAuth** flow for channel connection
3. **Integrate Sora2 API** for video generation
4. **Complete S3 service** for video storage
5. **Implement video generation pipeline** with Agenda jobs
6. **Add thumbnail generation** using FFmpeg
7. **Set up email service** for notifications
8. **Add quota enforcement** to prevent overage

## Development Notes

- All API responses follow the format: `{ success: boolean, data?: any, error?: any }`
- Frontend uses Zustand for global state (auth, user profile)
- Backend validates all inputs with express-validator
- Passwords are hashed with bcrypt (10 rounds)
- JWT tokens expire after 7 days
- Agenda jobs are persisted in MongoDB
- Storage calculations are in bytes, displayed as GB

## License

MIT
