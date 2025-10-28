import mongoose from 'mongoose';

const scheduledVideoSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  channelId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'YoutubeChannel',
    required: false // Optional - only required if publishing to YouTube
  },
  prompt: {
    type: String,
    required: true,
    maxlength: 1000
  },
  model: {
    type: String,
    enum: ['sora2', 'veo3'],
    default: 'sora2'
  },
  duration: {
    type: Number,
    enum: [4, 8, 12], // Sora 2 Standard official durations
    required: true,
    default: 8
  },
  aspectRatio: {
    type: String,
    enum: ['1080x1920', '1920x1080', '1024x1024'], // vertical, horizontal, square
    default: '1080x1920'
  },
  creditsRequired: {
    type: Number,
    required: true
  },
  scheduleType: {
    type: String,
    enum: ['once', 'cron', 'immediate'],
    required: true
  },
  scheduleValue: {
    type: String,
    required: true // ISO date for 'once', cron expression for 'cron'
  },
  agendaJobId: String, // Reference to Agenda.js job
  status: {
    type: String,
    enum: ['pending', 'scheduled', 'processing', 'completed', 'failed', 'canceled'],
    default: 'pending'
  },
  priority: {
    type: Number,
    default: 0
  },
  youtubeMetadata: {
    title: String,
    description: String,
    tags: [String],
    privacyStatus: {
      type: String,
      enum: ['public', 'unlisted', 'private'],
      default: 'public'
    }
  },
  errorMessage: String,
  lastRunAt: Date,
  nextRunAt: Date
}, {
  timestamps: true
});

// Indexes
scheduledVideoSchema.index({ userId: 1 });
scheduledVideoSchema.index({ channelId: 1 });
scheduledVideoSchema.index({ status: 1 });
scheduledVideoSchema.index({ nextRunAt: 1 });

export default mongoose.model('ScheduledVideo', scheduledVideoSchema);
