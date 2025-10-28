import Credit from '../models/Credit.js';
import StorageQuota from '../models/StorageQuota.js';
import Notification from '../models/Notification.js';
import { AppError } from '../middleware/errorHandler.js';

export const quotaService = {
  /**
   * Check if user has enough credits
   */
  async hasCredits(userId, required = 1) {
    const credit = await Credit.findOne({ userId });
    if (!credit || credit.balance < required) {
      return false;
    }
    return true;
  },

  /**
   * Deduct credits from user balance
   */
  async deductCredits(userId, amount, reason, videoGenerationId = null) {
    const credit = await Credit.findOne({ userId });

    if (!credit || credit.balance < amount) {
      throw new AppError('Insufficient credits', 402);
    }

    credit.balance -= amount;
    credit.transactions.push({
      type: 'deduct',
      amount,
      reason,
      videoGenerationId,
    });

    await credit.save();

    // Send notification if credits are low
    if (credit.balance < 5) {
      await Notification.create({
        userId,
        type: 'credits_low',
        title: 'Credits Running Low',
        message: `You have ${credit.balance} credits remaining. Purchase more to continue generating videos.`,
      });
    }

    return credit.balance;
  },

  /**
   * Add credits to user balance
   */
  async addCredits(userId, amount, reason) {
    let credit = await Credit.findOne({ userId });

    if (!credit) {
      credit = new Credit({ userId, balance: 0, transactions: [] });
    }

    credit.balance += amount;
    credit.transactions.push({
      type: 'add',
      amount,
      reason,
    });

    await credit.save();

    return credit.balance;
  },

  /**
   * Refund credits to user balance (for failed operations)
   */
  async refundCredits(userId, amount, reasonDescription, originalTransactionId = null) {
    let credit = await Credit.findOne({ userId });

    if (!credit) {
      credit = new Credit({ userId, balance: 0, transactions: [] });
    }

    credit.balance += amount;
    credit.transactions.push({
      type: 'refund',
      amount,
      reason: 'refund', // Use enum value
      description: reasonDescription, // Add detailed description
      videoGenerationId: originalTransactionId,
    });

    await credit.save();

    // Send notification about refund
    await Notification.create({
      userId,
      type: 'credits_low', // Reuse existing enum instead of credits_refunded
      title: 'Credits Refunded',
      message: `${amount} credit(s) have been refunded to your account. Reason: ${reasonDescription}`,
    });

    console.log(`💰 Refunded ${amount} credits to user ${userId}: ${reasonDescription}`);

    return credit.balance;
  },

  /**
   * Check if user has enough storage space
   */
  async hasStorage(userId, requiredBytes) {
    const storage = await StorageQuota.findOne({ userId });

    if (!storage) {
      throw new AppError('Storage quota not found', 404);
    }

    return storage.hasSpace(requiredBytes);
  },

  /**
   * Add storage usage
   */
  async addStorageUsage(userId, bytes) {
    const storage = await StorageQuota.findOne({ userId });

    if (!storage) {
      throw new AppError('Storage quota not found', 404);
    }

    const newUsage = storage.usedBytes + bytes;

    if (newUsage > storage.totalBytes) {
      throw new AppError('Storage quota exceeded', 507);
    }

    storage.usedBytes = newUsage;
    storage.videosCount += 1;
    await storage.save();

    // Send warning if storage > 80%
    const usagePercent = (newUsage / storage.totalBytes) * 100;
    if (usagePercent > 80 && usagePercent < 85) {
      await Notification.create({
        userId,
        type: 'storage_warning',
        title: 'Storage Almost Full',
        message: `You've used ${usagePercent.toFixed(0)}% of your storage. Consider deleting old videos or purchasing more space.`,
      });
    }

    return storage;
  },

  /**
   * Remove storage usage (when deleting video)
   */
  async removeStorageUsage(userId, bytes) {
    const storage = await StorageQuota.findOne({ userId });

    if (!storage) {
      throw new AppError('Storage quota not found', 404);
    }

    storage.usedBytes = Math.max(0, storage.usedBytes - bytes);
    storage.videosCount = Math.max(0, storage.videosCount - 1);
    await storage.save();

    return storage;
  },

  /**
   * Get user quota summary
   */
  async getQuotaSummary(userId) {
    const [credit, storage] = await Promise.all([
      Credit.findOne({ userId }),
      StorageQuota.findOne({ userId }),
    ]);

    return {
      credits: {
        balance: credit?.balance || 0,
      },
      storage: {
        usedBytes: storage?.usedBytes || 0,
        totalBytes: storage?.totalBytes || 0,
        usedGb: storage?.usedGb || 0,
        totalGb: storage?.totalGb || 0,
        usagePercent: storage?.usagePercent || 0,
        videosCount: storage?.videosCount || 0,
      },
    };
  },

  /**
   * Validate user can perform action (credits + storage)
   */
  async validateGeneration(userId, estimatedVideoSize) {
    // Check credits
    const hasCredits = await this.hasCredits(userId, 1);
    if (!hasCredits) {
      throw new AppError('Insufficient credits. Please purchase more credits.', 402);
    }

    // Check storage
    const hasStorage = await this.hasStorage(userId, estimatedVideoSize);
    if (!hasStorage) {
      throw new AppError('Insufficient storage space. Delete old videos or purchase more storage.', 507);
    }

    return true;
  },
};
