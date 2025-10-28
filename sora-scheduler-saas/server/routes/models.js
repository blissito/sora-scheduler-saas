import express from 'express';
import { getActiveModels } from '../config/ai-models.js';

const router = express.Router();

// Get list of active AI models
router.get('/active', (req, res) => {
  const models = getActiveModels();

  res.json({
    success: true,
    data: { models }
  });
});

export default router;
