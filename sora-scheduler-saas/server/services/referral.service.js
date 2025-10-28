import User from '../models/User.js';
import Referral from '../models/Referral.js';
import { AppError } from '../middleware/errorHandler.js';

export const referralService = {
  /**
   * Validate referral code and get referrer info
   */
  async validateCode(code) {
    const referrer = await User.findOne({ referralCode: code }).select('email referralCode');

    if (!referrer) {
      return { valid: false };
    }

    return {
      valid: true,
      referrerId: referrer._id,
      name: referrer.email.split('@')[0]
    };
  },

  /**
   * Create referral relationship
   */
  async createReferral(referrerId, referredUserId) {
    const referral = await Referral.create({
      referrer: referrerId,
      referred: referredUserId,
      bonusAwarded: true // Awarded immediately on signup
    });

    return referral;
  },

  /**
   * Get user's referral statistics
   */
  async getReferralStats(userId) {
    const user = await User.findById(userId).select('referralCode');

    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Count referrals
    const referrals = await Referral.find({ referrer: userId });
    const totalReferred = referrals.length;
    const creditsEarned = referrals.filter(r => r.bonusAwarded).length * 5;

    return {
      code: user.referralCode,
      link: `${process.env.CLIENT_URL}/register?ref=${user.referralCode}`,
      totalReferred,
      creditsEarned
    };
  },

  /**
   * List all referrals made by user
   */
  async listReferrals(userId) {
    const referrals = await Referral.find({ referrer: userId })
      .populate('referred', 'email createdAt')
      .sort({ createdAt: -1 });

    return referrals.map(ref => ({
      id: ref._id,
      email: ref.referred.email,
      registeredAt: ref.referred.createdAt,
      earnedCredits: ref.bonusAwarded ? 5 : 0,
      status: ref.bonusAwarded ? 'completed' : 'pending'
    }));
  }
};
