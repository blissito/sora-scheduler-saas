import { useState, useEffect } from 'preact/hooks';
import { useAuth } from '../../hooks/useAuth.js';
import { api } from '../../utils/api.js';

export function Scheduler() {
  const { credits } = useAuth();
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    prompt: '',
    model: 'sora2',
    channelId: '',
    scheduleType: 'once',
    scheduleValue: '',
    title: '',
    description: '',
    tags: '',
    privacyStatus: 'public'
  });

  useEffect(() => {
    loadChannels();
  }, []);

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

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (credits <= 0) {
      alert('You have no credits left. Please purchase more credits.');
      return;
    }

    if (!formData.channelId) {
      alert('Please connect a YouTube channel first.');
      return;
    }

    setLoading(true);

    try {
      await api.scheduleVideo({
        ...formData,
        youtubeMetadata: {
          title: formData.title || formData.prompt.substring(0, 100),
          description: formData.description,
          tags: formData.tags.split(',').map(t => t.trim()).filter(Boolean),
          privacyStatus: formData.privacyStatus
        }
      });

      alert('Video scheduled successfully! (Feature coming soon)');

      // Reset form
      setFormData({
        prompt: '',
        model: 'sora2',
        channelId: channels[0]?._id || '',
        scheduleType: 'once',
        scheduleValue: '',
        title: '',
        description: '',
        tags: '',
        privacyStatus: 'public'
      });
    } catch (error) {
      alert('Failed to schedule video: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  if (channels.length === 0) {
    return (
      <div className="card text-center py-12">
        <svg className="mx-auto h-12 w-12 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
        </svg>
        <h3 className="mt-4 text-lg font-medium text-gray-900">No YouTube channels connected</h3>
        <p className="mt-2 text-gray-600">Please connect a YouTube channel before scheduling videos</p>
        <a href="/channels" className="mt-4 inline-block btn-primary">
          Connect Channel
        </a>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Schedule Video Generation</h1>
        <p className="mt-2 text-gray-600">
          Create and schedule AI-generated videos for your YouTube channels
        </p>
        <p className="mt-1 text-sm text-primary-600 font-medium">
          {credits} credits remaining
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card space-y-6">
          <h2 className="text-lg font-semibold text-gray-900">Video Content</h2>

          {/* Prompt */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Video Prompt *
            </label>
            <textarea
              value={formData.prompt}
              onInput={(e) => handleChange('prompt', e.target.value)}
              required
              rows={4}
              className="input-field"
              placeholder="Describe the video you want to generate (e.g., 'A cinematic shot of a sunset over the ocean with waves crashing...')"
            />
            <p className="mt-1 text-xs text-gray-500">Be detailed and specific for best results</p>
          </div>

          {/* Model */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              AI Model *
            </label>
            <select
              value={formData.model}
              onChange={(e) => handleChange('model', e.target.value)}
              className="input-field"
            >
              <option value="sora2">Sora 2 (OpenAI)</option>
              <option value="veo3" disabled>Veo 3 (Coming Soon)</option>
            </select>
          </div>

          {/* Channel */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              YouTube Channel *
            </label>
            <select
              value={formData.channelId}
              onChange={(e) => handleChange('channelId', e.target.value)}
              className="input-field"
            >
              {channels.map((channel) => (
                <option key={channel._id} value={channel._id}>
                  {channel.channelName} ({channel.category || 'General'})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="card space-y-6">
          <h2 className="text-lg font-semibold text-gray-900">Scheduling</h2>

          {/* Schedule Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Schedule Type *
            </label>
            <select
              value={formData.scheduleType}
              onChange={(e) => handleChange('scheduleType', e.target.value)}
              className="input-field"
            >
              <option value="once">One-time</option>
              <option value="cron">Recurring (Cron)</option>
            </select>
          </div>

          {/* Schedule Value */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {formData.scheduleType === 'once' ? 'Date & Time *' : 'Cron Expression *'}
            </label>
            {formData.scheduleType === 'once' ? (
              <input
                type="datetime-local"
                value={formData.scheduleValue}
                onInput={(e) => handleChange('scheduleValue', e.target.value)}
                required
                className="input-field"
              />
            ) : (
              <>
                <input
                  type="text"
                  value={formData.scheduleValue}
                  onInput={(e) => handleChange('scheduleValue', e.target.value)}
                  required
                  className="input-field"
                  placeholder="0 9 * * 1 (Every Monday at 9am)"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Use cron syntax: minute hour day month weekday
                </p>
              </>
            )}
          </div>
        </div>

        <div className="card space-y-6">
          <h2 className="text-lg font-semibold text-gray-900">YouTube Metadata</h2>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Video Title
            </label>
            <input
              type="text"
              value={formData.title}
              onInput={(e) => handleChange('title', e.target.value)}
              className="input-field"
              placeholder="Leave empty to use prompt as title"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onInput={(e) => handleChange('description', e.target.value)}
              rows={3}
              className="input-field"
              placeholder="Video description for YouTube"
            />
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tags
            </label>
            <input
              type="text"
              value={formData.tags}
              onInput={(e) => handleChange('tags', e.target.value)}
              className="input-field"
              placeholder="ai, video, sora (comma-separated)"
            />
          </div>

          {/* Privacy */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Privacy Status
            </label>
            <select
              value={formData.privacyStatus}
              onChange={(e) => handleChange('privacyStatus', e.target.value)}
              className="input-field"
            >
              <option value="public">Public</option>
              <option value="unlisted">Unlisted</option>
              <option value="private">Private</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end space-x-4">
          <a href="/" className="btn-secondary">
            Cancel
          </a>
          <button
            type="submit"
            disabled={loading || credits <= 0}
            className="btn-primary"
          >
            {loading ? 'Scheduling...' : 'Schedule Video'}
          </button>
        </div>
      </form>
    </div>
  );
}
