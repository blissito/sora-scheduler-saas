import mongoose from 'mongoose';

const videoGenerationSchema = new mongoose.Schema({
  scheduledVideoId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ScheduledVideo',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  soraJobId: String, // Job ID from Sora/Veo3 API
  s3Key: String, // S3 object key for video
  s3ThumbnailKey: String, // S3 object key for thumbnail
  videoUrl: String, // Signed URL or public URL
  thumbnailUrl: String,
  fileSizeBytes: {
    type: Number,
    default: 0
  },
  durationSeconds: Number,
  resolution: String, // e.g., "1920x1080"
  youtubeVideoId: String,
  youtubeUrl: String,
  status: {
    type: String,
    enum: ['queued', 'generating', 'uploading_to_s3', 'generating_thumbnail', 'uploading_to_youtube', 'completed', 'failed'],
    default: 'queued'
  },
  metadata: {
    model: String,
    prompt: String,
    generationParams: mongoose.Schema.Types.Mixed
  },
  errorMessage: String,
  startedAt: Date,
  completedAt: Date,
  publishedAt: Date
}, {
  timestamps: true
});

// Virtuals
videoGenerationSchema.virtual('fileSizeMB').get(function() {
  return (this.fileSizeBytes / (1024 * 1024)).toFixed(2);
});

// Indexes
videoGenerationSchema.index({ userId: 1 });
videoGenerationSchema.index({ scheduledVideoId: 1 });
videoGenerationSchema.index({ status: 1 });
videoGenerationSchema.index({ createdAt: -1 });

// Enable virtuals
videoGenerationSchema.set('toJSON', { virtuals: true });
videoGenerationSchema.set('toObject', { virtuals: true });

export default mongoose.model('VideoGeneration', videoGenerationSchema);
