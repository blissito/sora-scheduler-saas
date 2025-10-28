import express from 'express';
import { authenticate } from '../middleware/auth.js';
import StorageQuota from '../models/StorageQuota.js';

const router = express.Router();

// Get storage info
router.get('/', authenticate, async (req, res, next) => {
  try {
    const storage = await StorageQuota.findOne({ userId: req.userId });

    res.json({
      success: true,
      data: { storage }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
