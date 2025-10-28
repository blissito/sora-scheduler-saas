import mongoose from 'mongoose';

const storageQuotaSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  usedBytes: {
    type: Number,
    default: 0,
    min: 0
  },
  totalBytes: {
    type: Number,
    default: 5 * 1024 * 1024 * 1024 // 5GB in bytes
  },
  videosCount: {
    type: Number,
    default: 0,
    min: 0
  }
}, {
  timestamps: true
});

// Virtual for used GB
storageQuotaSchema.virtual('usedGb').get(function() {
  return (this.usedBytes / (1024 * 1024 * 1024)).toFixed(2);
});

// Virtual for total GB
storageQuotaSchema.virtual('totalGb').get(function() {
  return (this.totalBytes / (1024 * 1024 * 1024)).toFixed(2);
});

// Virtual for usage percentage
storageQuotaSchema.virtual('usagePercent').get(function() {
  return ((this.usedBytes / this.totalBytes) * 100).toFixed(2);
});

// Method to check if user has enough storage
storageQuotaSchema.methods.hasSpace = function(requiredBytes) {
  return (this.usedBytes + requiredBytes) <= this.totalBytes;
};

// Index for quick user lookup
storageQuotaSchema.index({ userId: 1 });

// Enable virtuals in JSON
storageQuotaSchema.set('toJSON', { virtuals: true });
storageQuotaSchema.set('toObject', { virtuals: true });

export default mongoose.model('StorageQuota', storageQuotaSchema);
