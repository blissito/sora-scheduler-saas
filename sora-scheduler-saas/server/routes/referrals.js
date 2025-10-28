import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { referralService } from '../services/referral.service.js';

const router = express.Router();

// Get my referral code and stats (protected)
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const stats = await referralService.getReferralStats(req.userId);

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    next(error);
  }
});

// Validate referral code (public)
router.post('/validate', async (req, res, next) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        success: false,
        error: 'Referral code required'
      });
    }

    const result = await referralService.validateCode(code);

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
});

// List my referrals (protected)
router.get('/list', authenticate, async (req, res, next) => {
  try {
    const referrals = await referralService.listReferrals(req.userId);

    res.json({
      success: true,
      data: { referrals }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
