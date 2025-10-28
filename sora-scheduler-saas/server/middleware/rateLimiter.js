import rateLimit from 'express-rate-limit';

// Custom handler to return JSON instead of HTML
const rateLimitHandler = (req, res) => {
  res.status(429).json({
    success: false,
    error: {
      message: 'Too many requests from this IP, please try again later.',
    }
  });
};

const authRateLimitHandler = (req, res) => {
  res.status(429).json({
    success: false,
    error: {
      message: 'Too many authentication attempts, please try again later.',
    }
  });
};

export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'development' ? 100 : 5, // More lenient in development
  skipSuccessfulRequests: true,
  handler: authRateLimitHandler,
});
