import mongoose from 'mongoose';

const creditPackageSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  credits: {
    type: Number,
    required: true,
    min: 1
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  stripePriceId: {
    type: String,
    required: true,
    unique: true
  },
  badge: {
    type: String,
    enum: ['Popular', 'Best Value', null],
    default: null
  },
  active: {
    type: Boolean,
    default: true
  },
  order: {
    type: Number,
    required: true,
    default: 0
  }
}, {
  timestamps: true
});

// Index for sorting
creditPackageSchema.index({ order: 1 });

export default mongoose.model('CreditPackage', creditPackageSchema);
