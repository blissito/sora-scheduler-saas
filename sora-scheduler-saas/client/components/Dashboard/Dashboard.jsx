import { useState, useEffect } from 'preact/hooks';
import { useAuth } from '../../hooks/useAuth.js';
import { api } from '../../utils/api.js';

export function Dashboard() {
  const { user, credits, storage } = useAuth();
  const [stats, setStats] = useState({
    recentVideos: [],
    upcomingScheduled: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [videosRes, scheduledRes] = await Promise.all([
        api.getVideoLibrary({ limit: 5 }),
        api.getScheduledVideos()
      ]);

      setStats({
        recentVideos: videosRes.data.videos,
        upcomingScheduled: scheduledRes.data.scheduled.slice(0, 5)
      });
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const storagePercent = parseFloat(storage?.usagePercent || 0);
  const storageColor = storagePercent > 80 ? 'bg-red-500' : storagePercent > 60 ? 'bg-yellow-500' : 'bg-primary-500';

  return (
    <div className="space-y-6">
      {/* Welcome section with CTA */}
      <div className="card">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Welcome back, {user?.email?.split('@')[0]}!
            </h1>
            <p className="mt-2 text-gray-600">
              Here's what's happening with your video generation
            </p>
          </div>
          <a
            href="/generate"
            className="btn-primary px-6 py-3 text-lg whitespace-nowrap"
          >
            Generate Video
          </a>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Credits */}
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Créditos Disponibles</p>
              <p className="mt-2 text-3xl font-bold text-gray-900">{credits}</p>
              <p className="mt-1 text-sm text-gray-500">
                1 crédito ≈ 5 segundos de video
              </p>
            </div>
            <div className="p-3 bg-primary-100 rounded-lg">
              <svg className="w-8 h-8 text-primary-600" fill="currentColor" viewBox="0 0 20 20">
                <path d="M8.433 7.418c.155-.103.346-.196.567-.267v1.698a2.305 2.305 0 01-.567-.267C8.07 8.34 8 8.114 8 8c0-.114.07-.34.433-.582zM11 12.849v-1.698c.22.071.412.164.567.267.364.243.433.468.433.582 0 .114-.07.34-.433.582a2.305 2.305 0 01-.567.267z" />
              </svg>
            </div>
          </div>
          {credits < 5 && (
            <a href="/billing" className="mt-4 inline-block text-sm text-primary-600 hover:text-primary-700 font-medium">
              Comprar más créditos →
            </a>
          )}
        </div>

        {/* Storage */}
        <div className="card">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-600">Storage Used</p>
              <p className="mt-2 text-3xl font-bold text-gray-900">
                {storage?.usedGb} <span className="text-lg text-gray-500">/ {storage?.totalGb} GB</span>
              </p>
              <div className="mt-3 w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`${storageColor} h-2 rounded-full transition-all duration-300`}
                  style={{ width: `${Math.min(storagePercent, 100)}%` }}
                ></div>
              </div>
            </div>
          </div>
          {storagePercent > 80 && (
            <a href="/billing" className="mt-4 inline-block text-sm text-red-600 hover:text-red-700 font-medium">
              Buy more storage →
            </a>
          )}
        </div>

        {/* Referral CTA */}
        <div className="card bg-gradient-to-br from-purple-500 to-blue-500 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white/90">Gana Créditos Gratis</p>
              <p className="mt-2 text-3xl font-bold">+5 créditos</p>
              <p className="mt-1 text-sm text-white/80">
                Por cada amigo que invites
              </p>
            </div>
            <div className="p-3 bg-white/20 rounded-lg">
              <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
              </svg>
            </div>
          </div>
          <a href="/referrals" className="mt-4 inline-block text-sm text-white hover:text-white/90 font-semibold underline">
            Ver mi código de referidos →
          </a>
        </div>
      </div>

      {/* Recent activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent videos */}
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Videos</h2>
          {loading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : stats.recentVideos.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No videos yet</p>
              <a href="/generate" className="mt-2 inline-block text-primary-600 hover:text-primary-700">
                Generate your first video →
              </a>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.recentVideos.map((video) => (
                <div key={video._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {video.metadata?.prompt?.substring(0, 50)}...
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {video.fileSizeMB} MB • {new Date(video.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className={`ml-3 px-2 py-1 text-xs rounded ${
                    video.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {video.status}
                  </span>
                </div>
              ))}
            </div>
          )}
          <a href="/library" className="mt-4 inline-block text-sm text-primary-600 hover:text-primary-700 font-medium">
            View all videos →
          </a>
        </div>

        {/* Upcoming scheduled */}
        <div className="card">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Upcoming Scheduled</h2>
          {loading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : stats.upcomingScheduled.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No scheduled videos</p>
              <a href="/generate" className="mt-2 inline-block text-primary-600 hover:text-primary-700">
                Schedule a video →
              </a>
            </div>
          ) : (
            <div className="space-y-3">
              {stats.upcomingScheduled.map((scheduled) => (
                <div key={scheduled._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {scheduled.prompt?.substring(0, 50)}...
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      {scheduled.scheduleType === 'once'
                        ? new Date(scheduled.scheduleValue).toLocaleString()
                        : `Cron: ${scheduled.scheduleValue}`
                      }
                    </p>
                  </div>
                  <span className={`ml-3 px-2 py-1 text-xs rounded ${
                    scheduled.status === 'scheduled' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    {scheduled.status}
                  </span>
                </div>
              ))}
            </div>
          )}
          <a href="/generate" className="mt-4 inline-block text-sm text-primary-600 hover:text-primary-700 font-medium">
            Generate or schedule video →
          </a>
        </div>
      </div>
    </div>
  );
}
