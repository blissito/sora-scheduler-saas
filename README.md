# 🎬 Sora Scheduler SaaS

> Automated AI video generation and YouTube publishing platform powered by OpenAI Sora2 and Google Veo3

**Built by [Blissito](https://github.com/blissito)**

## 🚀 What is this?

Sora Scheduler is a production-ready MicroSaaS that automates the entire video content creation pipeline:

1. **Generate**: Create stunning AI videos using OpenAI's Sora2 or Google's Veo3
2. **Schedule**: Queue video generation jobs with intelligent scheduling
3. **Publish**: Automatically upload to YouTube with metadata and descriptions
4. **Monetize**: Built-in billing system with Stripe integration and credit packages

## ✨ Key Features

- **🤖 Multi-AI Model Support**: Switch between Sora2 and Veo3 based on your needs
- **📅 Smart Scheduling**: Agenda.js-powered job queue for reliable video processing
- **☁️ Cloud Storage**: AWS S3 integration for scalable video storage
- **💳 Billing System**: Complete Stripe integration with credit packages and referral system
- **📺 YouTube API**: Full automation from generation to publishing
- **🔐 Secure Auth**: JWT-based authentication with bcrypt password hashing
- **📊 Storage Quotas**: User-based storage management and quota tracking
- **📧 Email Notifications**: Nodemailer integration for user communications
- **⚡ Real-time Updates**: Monitor generation status in real-time
- **🎨 Modern UI**: Preact-based frontend with TailwindCSS

## 🛠️ Tech Stack

### Backend
- **Node.js + Express**: REST API server
- **MongoDB + Mongoose**: Database and ODM
- **Agenda.js**: Job scheduling and queue management
- **AWS S3**: Video storage and CDN
- **Stripe**: Payment processing
- **YouTube Data API v3**: Video uploads
- **OpenAI API**: Sora video generation
- **Google Cloud API**: Veo3 video generation

### Frontend
- **Preact**: Lightweight React alternative
- **Vite**: Lightning-fast build tool
- **TailwindCSS**: Utility-first CSS
- **Zustand**: State management

### DevOps & Tools
- **FFmpeg**: Video processing
- **Helmet**: Security headers
- **Rate Limiting**: API protection
- **CORS**: Cross-origin support
- **Compression**: Response compression

## 📦 Project Structure

```
sora-scheduler-saas/
├── server/
│   ├── config/         # Database and S3 configuration
│   ├── middleware/     # Auth and error handling
│   ├── models/         # Mongoose schemas
│   ├── routes/         # API endpoints
│   ├── services/       # Business logic (AI, YouTube, Stripe)
│   ├── jobs/           # Agenda job definitions
│   └── app.js          # Express server
├── src/                # Preact frontend
└── scripts/            # Utility scripts
```

## 🎯 Key Services

### Video Generation Pipeline
1. User requests video with prompt and parameters
2. Job queued in Agenda with selected AI model (Sora2/Veo3)
3. AI service generates video
4. Video uploaded to S3
5. Optional: Auto-publish to YouTube
6. User notified via email

### Billing & Credits
- Multiple credit packages available
- Stripe webhook integration for payment confirmation
- Referral system with rewards
- Automatic credit deduction on video generation

### Storage Management
- Per-user storage quotas
- Automatic tracking of S3 usage
- Storage cleanup utilities
- Presigned URLs for secure access

## 🔧 Configuration

The project uses environment variables for all sensitive data:
- Database connections (MongoDB)
- API keys (OpenAI, Google Cloud, YouTube, Stripe)
- AWS credentials
- JWT secrets
- Email SMTP settings

## 🚫 No Mocks Philosophy

This project follows a **strict no-mocks policy**. Every integration is production-ready:
- ✅ Real OpenAI API calls
- ✅ Real Google Cloud API
- ✅ Real Stripe payments
- ✅ Real AWS S3 storage
- ✅ Real YouTube uploads
- ✅ Real email sending

No simulation. No fake data. Production-ready from day one.

## 📊 Database Models

- **User**: Authentication and profile
- **VideoGeneration**: Video metadata and status tracking
- **StorageQuota**: Per-user storage limits
- **YoutubeChannel**: Connected YouTube channels
- **CreditPackage**: Available credit tiers
- **Purchase**: Transaction history
- **Referral**: Referral program data

## 🎨 Features In Detail

### AI Video Generation
- Support for both Sora2 and Veo3
- Customizable generation parameters
- Status tracking (pending, processing, completed, failed)
- Automatic retry mechanisms

### YouTube Integration
- OAuth2 authentication
- Multi-channel support
- Scheduled publishing
- Metadata management
- Privacy settings

### Admin Tools
- Job monitoring scripts
- Stuck video cleanup utilities
- Storage audit tools
- Database seed scripts

## 🔒 Security Features

- Helmet.js for HTTP headers
- Rate limiting on all endpoints
- JWT token authentication
- Bcrypt password hashing
- CORS configuration
- Input validation with express-validator
- Secure S3 presigned URLs

## 📝 License

MIT

---

**Made with ❤️ by [Blissito](https://github.com/blissito)**

*Turning AI video generation into a complete SaaS business*
