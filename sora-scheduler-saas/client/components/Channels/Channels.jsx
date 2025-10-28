import { useState, useEffect } from 'preact/hooks';
import { api } from '../../utils/api.js';

export function Channels() {
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    // Check for OAuth callback status in URL
    const params = new URLSearchParams(window.location.search);
    const status = params.get('status');
    const channelName = params.get('channel');
    const errorMsg = params.get('message');

    if (status === 'success') {
      setMessage({ type: 'success', text: `Successfully connected ${channelName}!` });
      // Clean up URL
      window.history.replaceState({}, '', '/channels');
    } else if (status === 'error') {
      setMessage({ type: 'error', text: `Failed to connect: ${errorMsg || 'Unknown error'}` });
      window.history.replaceState({}, '', '/channels');
    }

    loadChannels();
  }, []);

  const loadChannels = async () => {
    try {
      const { data } = await api.getChannels();
      setChannels(data.channels);
    } catch (error) {
      console.error('Failed to load channels:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleConnectChannel = async () => {
    try {
      // Get OAuth URL from backend
      const { data } = await api.request('/channels/oauth/authorize');
      // Redirect to Google OAuth
      window.location.href = data.authUrl;
    } catch (error) {
      alert('Failed to start OAuth flow: ' + error.message);
    }
  };

  const handleDisconnect = async (channelId) => {
    if (!confirm('Are you sure you want to disconnect this channel?')) {
      return;
    }

    try {
      await api.disconnectChannel(channelId);
      setChannels(channels.filter(c => c._id !== channelId));
    } catch (error) {
      alert('Failed to disconnect channel: ' + error.message);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Success/Error message */}
      {message && (
        <div className={`p-4 rounded-lg ${
          message.type === 'success' ? 'bg-green-100 border border-green-400 text-green-700' : 'bg-red-100 border border-red-400 text-red-700'
        }`}>
          <div className="flex justify-between items-center">
            <p>{message.text}</p>
            <button onClick={() => setMessage(null)} className="text-gray-500 hover:text-gray-700">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">YouTube Channels</h1>
          <p className="mt-2 text-gray-600">Connect and manage your YouTube channels</p>
        </div>
        <button onClick={handleConnectChannel} className="btn-primary">
          <svg className="w-5 h-5 inline-block mr-2 -mt-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Connect Channel
        </button>
      </div>

      {channels.length === 0 ? (
        <div className="card text-center py-12">
          <svg className="mx-auto h-12 w-12 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">No channels connected</h3>
          <p className="mt-2 text-gray-600">Connect your first YouTube channel to start publishing videos</p>
          <button onClick={handleConnectChannel} className="mt-4 btn-primary">
            Connect YouTube Channel
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {channels.map((channel) => (
            <div key={channel._id} className="card">
              <div className="flex items-start space-x-4">
                {channel.channelThumbnail ? (
                  <img
                    src={channel.channelThumbnail}
                    alt={channel.channelName}
                    className="w-16 h-16 rounded-full"
                  />
                ) : (
                  <div className="w-16 h-16 bg-red-600 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                    {channel.channelName[0]}
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-semibold text-gray-900 truncate">
                    {channel.channelName}
                  </h3>
                  <p className="text-sm text-gray-600 mt-1">
                    Category: {channel.category || 'General'}
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    Connected {new Date(channel.connectedAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex space-x-2">
                <button
                  onClick={() => handleDisconnect(channel._id)}
                  className="flex-1 btn-danger text-sm py-2"
                >
                  Disconnect
                </button>
                <a
                  href={`https://youtube.com/channel/${channel.channelId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 btn-secondary text-sm py-2 text-center"
                >
                  View Channel
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
