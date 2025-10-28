import express from 'express';
import { authenticate } from '../middleware/auth.js';
import Credit from '../models/Credit.js';
import StorageQuota from '../models/StorageQuota.js';

const router = express.Router();

// Get user profile with credits and storage
router.get('/profile', authenticate, async (req, res, next) => {
  try {
    const [credit, storage] = await Promise.all([
      Credit.findOne({ userId: req.userId }),
      StorageQuota.findOne({ userId: req.userId })
    ]);

    res.json({
      success: true,
      data: {
        user: req.user,
        credits: credit?.balance || 0,
        storage: {
          usedGb: storage?.usedGb || 0,
          totalGb: storage?.totalGb || 5,
          usagePercent: storage?.usagePercent || 0
        }
      }
    });
  } catch (error) {
    next(error);
  }
});

// Update user profile
router.patch('/profile', authenticate, async (req, res, next) => {
  try {
    // TODO: Implement profile updates
    res.json({ success: true, message: 'Profile update coming soon' });
  } catch (error) {
    next(error);
  }
});

export default router;
