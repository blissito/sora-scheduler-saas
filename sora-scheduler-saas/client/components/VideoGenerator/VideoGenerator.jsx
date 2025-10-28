import { useState, useEffect } from 'preact/hooks';
import { useAuth } from '../../hooks/useAuth.js';
import { api } from '../../utils/api.js';
import { PROMPT_TEMPLATES, CATEGORIES } from '../../data/promptTemplates.js';

// Fixed aspect ratios (these don't change by model)
const ASPECT_RATIOS = [
  {
    value: '1080x1920',
    label: 'Vertical (9:16)',
    icon: '📱',
    description: 'Ideal para TikTok, Reels, Shorts'
  },
  {
    value: '1920x1080',
    label: 'Horizontal (16:9)',
    icon: '🖥️',
    description: 'Ideal para YouTube, paisajes'
  },
  {
    value: '1024x1024',
    label: 'Cuadrado (1:1)',
    icon: '⬛',
    description: 'Ideal para Instagram feed'
  }
];

export function VideoGenerator() {
  const { credits } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingModels, setLoadingModels] = useState(true);
  const [improving, setImproving] = useState(false);
  const [channels, setChannels] = useState([]);
  const [availableModels, setAvailableModels] = useState([]);
  const [durations, setDurations] = useState([]);

  const [formData, setFormData] = useState({
    prompt: '',
    duration: 8, // Default to 8s (Sora 2 Standard middle option)
    aspectRatio: '1080x1920',
    scheduleFor: null,
    publishToYoutube: false,
    channelId: '',
    metadata: {
      title: '',
      description: '',
      tags: '',
      privacyStatus: 'private'
    }
  });

  useEffect(() => {
    loadModels();
    loadChannels();
  }, []);

  const loadModels = async () => {
    try {
      const response = await fetch('/api/models/active');
      const { data } = await response.json();
      setAvailableModels(data.models);

      // Get durations from sora2 model
      const sora2 = data.models.find(m => m.id === 'sora2');
      if (sora2) {
        const mappedDurations = sora2.durations.map(d => ({
          seconds: d.seconds,
          credits: d.credits,
          label: d.label.replace(' segundos', 's'),
          description: d.description
        }));
        console.log('✅ Duraciones cargadas desde API:', mappedDurations);
        setDurations(mappedDurations);
      }
    } catch (error) {
      console.error('Failed to load models:', error);
    } finally {
      setLoadingModels(false);
    }
  };

  const loadChannels = async () => {
    try {
      const { data } = await api.getChannels();
      setChannels(data.channels);
      if (data.channels.length > 0) {
        setFormData(prev => ({ ...prev, channelId: data.channels[0]._id }));
      }
    } catch (error) {
      console.error('Failed to load channels:', error);
    }
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleMetadataChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      metadata: { ...prev.metadata, [field]: value }
    }));
  };

  const useTemplate = (template) => {
    setFormData(prev => ({
      ...prev,
      prompt: template.prompt,
      duration: template.duration
    }));
  };

  const improvePrompt = async () => {
    if (!formData.prompt.trim()) return;

    setImproving(true);
    try {
      const { data } = await api.improvePrompt(formData.prompt);
      setFormData(prev => ({ ...prev, prompt: data.improvedPrompt }));
    } catch (error) {
      alert('Failed to improve prompt: ' + error.message);
    } finally {
      setImproving(false);
    }
  };

  const autoGenerateMetadata = async () => {
    if (!formData.prompt.trim()) return;

    try {
      const { data } = await api.generateMetadata(formData.prompt, formData.duration);
      setFormData(prev => ({
        ...prev,
        metadata: {
          ...prev.metadata,
          title: data.title || formData.prompt.substring(0, 100),
          description: data.description || '',
          tags: data.tags ? data.tags.join(', ') : ''
        }
      }));
    } catch (error) {
      console.error('Failed to generate metadata:', error);
    }
  };

  const getRequiredCredits = () => {
    const duration = durations.find(d => d.seconds === formData.duration);
    return duration ? duration.credits : 0;
  };

  const canProceed = () => {
    const requiredCredits = getRequiredCredits();
    if (credits < requiredCredits) return false;

    switch (step) {
      case 1:
        return formData.prompt.trim().length > 0;
      case 2:
        if (formData.publishToYoutube && !formData.channelId) return false;
        return true;
      case 3:
        if (formData.publishToYoutube && !formData.metadata.title.trim()) return false;
        return true;
      default:
        return false;
    }
  };

  const handleNext = async () => {
    if (step === 2 && formData.publishToYoutube && !formData.metadata.title) {
      await autoGenerateMetadata();
    }
    setStep(step + 1);
  };

  const handleSubmit = async () => {
    const requiredCredits = getRequiredCredits();

    if (credits < requiredCredits) {
      alert(`Insuf créditos. Necesitas ${requiredCredits}, tienes ${credits}`);
      return;
    }

    setLoading(true);

    try {
      const payload = {
        prompt: formData.prompt,
        model: 'sora2',
        duration: formData.duration,
        aspectRatio: formData.aspectRatio,
        scheduleFor: formData.scheduleFor,
        publishToYoutube: formData.publishToYoutube,
        channelId: formData.publishToYoutube ? formData.channelId : null,
        metadata: formData.publishToYoutube ? {
          ...formData.metadata,
          tags: formData.metadata.tags.split(',').map(t => t.trim()).filter(Boolean)
        } : {}
      };

      const { data } = await api.generateVideo(payload);

      alert(data.message || 'Video generation started!');

      // Reset and go back to home
      window.location.href = '/';
    } catch (error) {
      alert('Error: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const requiredCredits = getRequiredCredits();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="card">
        <h1 className="text-2xl font-bold text-gray-900">Generate Video</h1>
        <p className="mt-1 text-sm text-gray-600">Step {step} of 3</p>
        <div className="mt-2 flex items-center gap-2 text-sm">
          <span className="font-medium text-primary-600">{credits} créditos disponibles</span>
          <span className="text-gray-400">•</span>
          <span className="text-gray-600">
            Este video cuesta {requiredCredits} crédito{requiredCredits !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Step 1: Prompt */}
      {step === 1 && (
        <div className="card space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Describe tu video</h2>

          {/* Template Selector */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Usar template (opcional)
            </label>
            <select
              onChange={(e) => {
                if (e.target.value) {
                  const template = PROMPT_TEMPLATES.find(t => t.id === e.target.value);
                  if (template) useTemplate(template);
                }
              }}
              className="input-field"
            >
              <option value="">-- Seleccionar template --</option>
              {CATEGORIES.filter(c => c !== 'All').map(category => (
                <optgroup key={category} label={category}>
                  {PROMPT_TEMPLATES.filter(t => t.category === category).map(template => (
                    <option key={template.id} value={template.id}>
                      {template.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Prompt Input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Prompt *
            </label>
            <textarea
              value={formData.prompt}
              onInput={(e) => handleChange('prompt', e.target.value)}
              rows={6}
              maxLength={1000}
              className="input-field"
              placeholder="Describe el video que quieres generar. Sé específico con detalles visuales, movimiento de cámara, iluminación, etc."
            />
            <div className="flex justify-between items-center mt-1">
              <p className="text-xs text-gray-500">
                {formData.prompt.length}/1000 caracteres
              </p>
              <button
                type="button"
                onClick={improvePrompt}
                disabled={improving || !formData.prompt.trim()}
                className="text-sm text-primary-600 hover:text-primary-700 font-medium disabled:opacity-50"
              >
                {improving ? 'Mejorando...' : '✨ Mejorar con IA'}
              </button>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex justify-end space-x-3">
            <a href="/" className="btn-secondary">Cancelar</a>
            <button
              onClick={handleNext}
              disabled={!canProceed()}
              className="btn-primary"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Settings */}
      {step === 2 && (
        <div className="card space-y-6">
          <h2 className="text-lg font-semibold text-gray-900">Configuración</h2>

          {/* Duration */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Duración del video *
            </label>
            {loadingModels ? (
              <div className="text-center py-8 text-gray-500">Cargando opciones...</div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {durations.map(d => (
                  <button
                    key={d.seconds}
                    type="button"
                    onClick={() => handleChange('duration', d.seconds)}
                    className={`p-4 rounded-lg border-2 text-center transition ${
                      formData.duration === d.seconds
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="text-2xl font-bold text-gray-900">{d.label}</div>
                    <div className="text-xs text-gray-500 mt-1">{d.description}</div>
                    <div className="text-sm text-gray-600 mt-1 font-medium">{d.credits} crédito{d.credits !== 1 ? 's' : ''}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Aspect Ratio */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Formato del video *
            </label>
            <div className="grid grid-cols-3 gap-3">
              {ASPECT_RATIOS.map(ar => (
                <button
                  key={ar.value}
                  type="button"
                  onClick={() => handleChange('aspectRatio', ar.value)}
                  className={`p-4 rounded-lg border-2 text-center transition ${
                    formData.aspectRatio === ar.value
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="text-3xl mb-2">{ar.icon}</div>
                  <div className="text-sm font-semibold text-gray-900">{ar.label}</div>
                  <div className="text-xs text-gray-500 mt-1">{ar.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Schedule */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Cuándo generar
            </label>
            <div className="space-y-2">
              <label className="flex items-center">
                <input
                  type="radio"
                  checked={!formData.scheduleFor}
                  onChange={() => handleChange('scheduleFor', null)}
                  className="mr-2"
                />
                <span className="text-sm text-gray-700">Ahora (genera inmediatamente)</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  checked={!!formData.scheduleFor}
                  onChange={() => handleChange('scheduleFor', new Date(Date.now() + 3600000).toISOString())}
                  className="mr-2"
                />
                <span className="text-sm text-gray-700">Programar para después</span>
              </label>
            </div>

            {formData.scheduleFor && (
              <input
                type="datetime-local"
                value={formData.scheduleFor ? new Date(formData.scheduleFor).toISOString().slice(0, 16) : ''}
                onInput={(e) => handleChange('scheduleFor', e.target.value ? new Date(e.target.value).toISOString() : null)}
                className="input-field mt-2"
              />
            )}
          </div>

          {/* YouTube Publishing */}
          <div>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.publishToYoutube}
                onChange={(e) => handleChange('publishToYoutube', e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm font-medium text-gray-700">Publicar en YouTube</span>
            </label>

            {formData.publishToYoutube && (
              <div className="mt-3">
                {channels.length === 0 ? (
                  <p className="text-sm text-red-600">
                    Necesitas conectar un canal de YouTube primero.{' '}
                    <a href="/channels" className="underline">Conectar canal</a>
                  </p>
                ) : (
                  <select
                    value={formData.channelId}
                    onChange={(e) => handleChange('channelId', e.target.value)}
                    className="input-field"
                  >
                    {channels.map(channel => (
                      <option key={channel._id} value={channel._id}>
                        {channel.channelName}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="flex justify-between">
            <button onClick={() => setStep(1)} className="btn-secondary">
              Atrás
            </button>
            <button
              onClick={handleNext}
              disabled={!canProceed()}
              className="btn-primary"
            >
              {formData.publishToYoutube ? 'Siguiente' : 'Generar Video'}
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Metadata (only if publishing to YouTube) */}
      {step === 3 && formData.publishToYoutube && (
        <div className="card space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Metadata de YouTube</h2>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Título *
            </label>
            <input
              type="text"
              value={formData.metadata.title}
              onInput={(e) => handleMetadataChange('title', e.target.value)}
              maxLength={100}
              className="input-field"
              placeholder="Título del video en YouTube"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Descripción
            </label>
            <textarea
              value={formData.metadata.description}
              onInput={(e) => handleMetadataChange('description', e.target.value)}
              rows={3}
              className="input-field"
              placeholder="Descripción del video (opcional)"
            />
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tags
            </label>
            <input
              type="text"
              value={formData.metadata.tags}
              onInput={(e) => handleMetadataChange('tags', e.target.value)}
              className="input-field"
              placeholder="ai, video, sora (separados por comas)"
            />
          </div>

          {/* Privacy */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Privacidad
            </label>
            <select
              value={formData.metadata.privacyStatus}
              onChange={(e) => handleMetadataChange('privacyStatus', e.target.value)}
              className="input-field"
            >
              <option value="private">Privado</option>
              <option value="unlisted">No listado</option>
              <option value="public">Público</option>
            </select>
          </div>

          {/* Navigation */}
          <div className="flex justify-between">
            <button onClick={() => setStep(2)} className="btn-secondary">
              Atrás
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading || !canProceed()}
              className="btn-primary"
            >
              {loading ? 'Generando...' : 'Generar Video'}
            </button>
          </div>
        </div>
      )}

      {/* Step 3 for immediate generation (no YouTube) */}
      {step === 3 && !formData.publishToYoutube && (
        <div className="card space-y-4">
          <h2 className="text-lg font-semibold text-gray-900">Confirmar</h2>

          <div className="bg-gray-50 rounded-lg p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Duración:</span>
              <span className="font-medium text-gray-900">{formData.duration} segundos</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Formato:</span>
              <span className="font-medium text-gray-900">
                {ASPECT_RATIOS.find(ar => ar.value === formData.aspectRatio)?.label || formData.aspectRatio}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Costo:</span>
              <span className="font-medium text-gray-900">{requiredCredits} crédito{requiredCredits !== 1 ? 's' : ''}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Generación:</span>
              <span className="font-medium text-gray-900">
                {formData.scheduleFor ? 'Programada' : 'Inmediata'}
              </span>
            </div>
          </div>

          <div className="flex justify-between">
            <button onClick={() => setStep(2)} className="btn-secondary">
              Atrás
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="btn-primary"
            >
              {loading ? 'Generando...' : 'Generar Video'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
