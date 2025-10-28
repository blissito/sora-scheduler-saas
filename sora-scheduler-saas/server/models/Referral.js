import mongoose from 'mongoose';

const referralSchema = new mongoose.Schema({
  referrer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  referred: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  bonusAwarded: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Index for referrer queries
referralSchema.index({ referrer: 1, createdAt: -1 });

export default mongoose.model('Referral', referralSchema);
