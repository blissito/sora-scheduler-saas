import { AI_MODELS, isModelEnabled } from '../config/ai-models.js';
import { soraService } from './sora.service.js';
import { veoService } from './veo.service.js';
import { AppError } from '../middleware/errorHandler.js';

/**
 * AI Service Factory
 * Returns the appropriate AI service based on model ID
 */
export function getAIService(modelId) {
  // Check if model exists and is enabled
  if (!AI_MODELS[modelId]) {
    throw new AppError(`Unknown AI model: ${modelId}`, 400);
  }

  if (!isModelEnabled(modelId)) {
    throw new AppError(`AI model ${modelId} is not currently available`, 400);
  }

  // Return appropriate service
  switch (modelId) {
    case 'sora2':
      return soraService;

    case 'veo3':
      return veoService;

    default:
      throw new AppError(`No service implementation for model: ${modelId}`, 500);
  }
}
