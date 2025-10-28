import express from 'express';
import { body, validationResult } from 'express-validator';
import { authService } from '../services/auth.service.js';
import { referralService } from '../services/referral.service.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Validation middleware
const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }
  next();
};

// Register
router.post('/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const { email, password, ref } = req.body;

      // Register user (with optional referral code)
      const result = await authService.register(email, password, ref);

      // If referred, create referral relationship
      if (ref && result.user.referredBy) {
        await referralService.createReferral(result.user.referredBy, result.user.id);
      }

      // Set HTTP-only cookie
      res.cookie('token', result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });

      res.status(201).json({
        success: true,
        data: {
          user: result.user
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Login
router.post('/login',
  authRateLimiter,
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty()
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const result = await authService.login(email, password);

      // Set HTTP-only cookie
      res.cookie('token', result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000
      });

      res.json({
        success: true,
        data: {
          user: result.user
        }
      });
    } catch (error) {
      next(error);
    }
  }
);

// Logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ success: true, message: 'Logged out successfully' });
});

// Get current user
router.get('/me', authenticate, async (req, res, next) => {
  try {
    res.json({
      success: true,
      data: {
        user: req.user
      }
    });
  } catch (error) {
    next(error);
  }
});

// Request password reset
router.post('/forgot-password',
  authRateLimiter,
  [body('email').isEmail().normalizeEmail()],
  validateRequest,
  async (req, res, next) => {
    try {
      const { email } = req.body;
      const result = await authService.requestPasswordReset(email);
      res.json({ success: true, message: result.message });
    } catch (error) {
      next(error);
    }
  }
);

// Reset password
router.post('/reset-password',
  authRateLimiter,
  [
    body('token').notEmpty(),
    body('password').isLength({ min: 8 })
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const { token, password } = req.body;
      const result = await authService.resetPassword(token, password);
      res.json({ success: true, message: result.message });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
