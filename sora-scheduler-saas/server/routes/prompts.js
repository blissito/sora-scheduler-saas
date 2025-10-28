import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { improvePrompt, generateMetadata } from '../services/prompt.service.js';

const router = express.Router();

// Improve user prompt
router.post('/improve', authenticate, async (req, res, next) => {
  try {
    const { prompt } = req.body;

    if (!prompt || prompt.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: { message: 'Prompt is required' }
      });
    }

    if (prompt.length > 1000) {
      return res.status(400).json({
        success: false,
        error: { message: 'Prompt is too long (max 1000 characters)' }
      });
    }

    const improvedPrompt = await improvePrompt(prompt);

    res.json({
      success: true,
      data: {
        originalPrompt: prompt,
        improvedPrompt
      }
    });
  } catch (error) {
    next(error);
  }
});

// Generate YouTube metadata
router.post('/metadata', authenticate, async (req, res, next) => {
  try {
    const { prompt, duration } = req.body;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        error: { message: 'Prompt is required' }
      });
    }

    const metadata = await generateMetadata(prompt, duration || 10);

    res.json({
      success: true,
      data: metadata
    });
  } catch (error) {
    next(error);
  }
});

export default router;
