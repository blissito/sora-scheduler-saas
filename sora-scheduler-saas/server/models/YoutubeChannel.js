import mongoose from 'mongoose';
import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex');
const ALGORITHM = 'aes-256-gcm';

// Simple encryption for tokens
function encrypt(text) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'hex'), iv);

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  return {
    iv: iv.toString('hex'),
    encryptedData: encrypted,
    authTag: authTag.toString('hex')
  };
}

function decrypt(encrypted) {
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    Buffer.from(ENCRYPTION_KEY, 'hex'),
    Buffer.from(encrypted.iv, 'hex')
  );

  decipher.setAuthTag(Buffer.from(encrypted.authTag, 'hex'));

  let decrypted = decipher.update(encrypted.encryptedData, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

const youtubeChannelSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  channelId: {
    type: String,
    required: true
  },
  channelName: {
    type: String,
    required: true
  },
  channelThumbnail: String,
  category: {
    type: String,
    default: 'General'
  },
  accessToken: {
    iv: String,
    encryptedData: String,
    authTag: String
  },
  refreshToken: {
    iv: String,
    encryptedData: String,
    authTag: String
  },
  tokenExpiry: Date,
  isActive: {
    type: Boolean,
    default: true
  },
  connectedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Methods to set/get encrypted tokens
youtubeChannelSchema.methods.setAccessToken = function(token) {
  this.accessToken = encrypt(token);
};

youtubeChannelSchema.methods.getAccessToken = function() {
  if (!this.accessToken) return null;
  return decrypt(this.accessToken);
};

youtubeChannelSchema.methods.setRefreshToken = function(token) {
  this.refreshToken = encrypt(token);
};

youtubeChannelSchema.methods.getRefreshToken = function() {
  if (!this.refreshToken) return null;
  return decrypt(this.refreshToken);
};

// Indexes
youtubeChannelSchema.index({ userId: 1 });
youtubeChannelSchema.index({ channelId: 1 });
youtubeChannelSchema.index({ userId: 1, channelId: 1 }, { unique: true });

export default mongoose.model('YoutubeChannel', youtubeChannelSchema);
