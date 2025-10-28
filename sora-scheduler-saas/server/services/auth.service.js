import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';
import Credit from '../models/Credit.js';
import StorageQuota from '../models/StorageQuota.js';
import { AppError } from '../middleware/errorHandler.js';

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export const authService = {
  // Generate JWT token
  generateToken(userId) {
    return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  },

  // Verify JWT token
  verifyToken(token) {
    try {
      return jwt.verify(token, JWT_SECRET);
    } catch (error) {
      throw new AppError('Invalid or expired token', 401);
    }
  },

  // Register new user
  async register(email, password, referralCode = null) {
    // Check if user exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw new AppError('Email already registered', 400);
    }

    // Validate referral code if provided
    let referrer = null;
    if (referralCode) {
      referrer = await User.findOne({ referralCode });
      if (!referrer) {
        throw new AppError('Invalid referral code', 400);
      }
    }

    // Create user
    const user = await User.create({
      email,
      password,
      referredBy: referrer?._id,
      verificationToken: crypto.randomBytes(32).toString('hex')
    });

    // Create credit balance (10 base credits)
    const initialCredits = 10;
    await Credit.create({
      userId: user._id,
      balance: initialCredits,
      transactions: [{
        type: 'add',
        amount: initialCredits,
        reason: 'bonus'
      }]
    });

    // If referred, give bonus to referrer (+5)
    if (referrer) {
      await Credit.findOneAndUpdate(
        { userId: referrer._id },
        {
          $inc: { balance: 5 },
          $push: {
            transactions: {
              type: 'add',
              amount: 5,
              reason: 'bonus'
            }
          }
        },
        { upsert: true }
      );
    }

    // Create storage quota (5GB base)
    await StorageQuota.create({
      userId: user._id,
      totalBytes: 5 * 1024 * 1024 * 1024 // 5GB
    });

    // Generate token
    const token = this.generateToken(user._id);

    return {
      user: {
        id: user._id,
        email: user.email,
        emailVerified: user.emailVerified
      },
      token
    };
  },

  // Login user
  async login(email, password) {
    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      throw new AppError('Invalid credentials', 401);
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      throw new AppError('Invalid credentials', 401);
    }

    // Generate token
    const token = this.generateToken(user._id);

    return {
      user: {
        id: user._id,
        email: user.email,
        emailVerified: user.emailVerified
      },
      token
    };
  },

  // Get user by ID
  async getUserById(userId) {
    const user = await User.findById(userId).select('-password');
    if (!user) {
      throw new AppError('User not found', 404);
    }
    return user;
  },

  // Request password reset
  async requestPasswordReset(email) {
    const user = await User.findOne({ email });
    if (!user) {
      // Don't reveal if email exists
      return { message: 'If email exists, reset link has been sent' };
    }

    user.resetPasswordToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
    await user.save();

    // TODO: Send email with reset link
    // await emailService.sendPasswordReset(user.email, user.resetPasswordToken);

    return { message: 'Password reset email sent' };
  },

  // Reset password
  async resetPassword(token, newPassword) {
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      throw new AppError('Invalid or expired reset token', 400);
    }

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return { message: 'Password reset successful' };
  }
};
