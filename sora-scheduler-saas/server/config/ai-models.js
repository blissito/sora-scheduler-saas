/**
 * AI Models Configuration
 * Centralized configuration for available AI video generation models
 */

export const AI_MODELS = {
  sora2: {
    id: 'sora2',
    name: 'Sora 2',
    provider: 'OpenAI',
    enabled: true,
    durations: [
      { seconds: 4, credits: 1, label: '4 segundos', description: 'Clips muy cortos' },
      { seconds: 8, credits: 2, label: '8 segundos', description: 'Escenas breves' },
      { seconds: 12, credits: 3, label: '12 segundos', description: 'Historias cortas' }
    ],
    resolutions: ['1080x1920', '1920x1080', '1024x1024']
  },
  veo3: {
    id: 'veo3',
    name: 'Veo 3',
    provider: 'Google DeepMind',
    enabled: false, // Will be enabled when API is available
    durations: [
      { seconds: 5, credits: 1, label: '5 segundos' },
      { seconds: 10, credits: 2, label: '10 segundos' }
    ],
    resolutions: ['1080x1920']
  }
};

/**
 * Get list of currently enabled models
 */
export function getActiveModels() {
  return Object.entries(AI_MODELS)
    .filter(([key, model]) => model.enabled)
    .map(([key, model]) => model);
}

/**
 * Get model configuration by ID
 */
export function getModel(modelId) {
  return AI_MODELS[modelId] || null;
}

/**
 * Calculate credits needed for a video generation
 */
export function calculateCredits(modelId, durationSeconds) {
  const model = AI_MODELS[modelId];
  if (!model) return null;

  const durationConfig = model.durations.find(d => d.seconds === durationSeconds);
  return durationConfig ? durationConfig.credits : null;
}

/**
 * Get available durations for a model
 */
export function getModelDurations(modelId) {
  const model = AI_MODELS[modelId];
  return model ? model.durations : [];
}

/**
 * Check if model is available
 */
export function isModelEnabled(modelId) {
  return AI_MODELS[modelId]?.enabled || false;
}
