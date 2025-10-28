import mongoose from 'mongoose';

const creditSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  balance: {
    type: Number,
    default: 0,
    min: 0
  },
  // Track credit transactions
  transactions: [{
    type: {
      type: String,
      enum: ['add', 'deduct', 'reset', 'refund'],
      required: true
    },
    amount: {
      type: Number,
      required: true
    },
    reason: {
      type: String,
      enum: ['subscription_renewal', 'purchase', 'video_generation', 'refund', 'bonus'],
      required: true
    },
    description: {
      type: String,
      // Optional field for additional details (e.g., refund reasons)
    },
    videoGenerationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VideoGeneration'
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

// Index for quick user lookup
creditSchema.index({ userId: 1 });

export default mongoose.model('Credit', creditSchema);
