import { useEffect } from 'preact/hooks';

export function VideoPlayer({ video, onClose }) {
  // Close on Escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  // Close when clicking on backdrop
  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75 p-4"
      onClick={handleBackdropClick}
    >
      <div className="relative w-full max-w-4xl bg-white rounded-lg shadow-xl">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 text-white bg-black bg-opacity-50 hover:bg-opacity-75 rounded-full p-2"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Video player */}
        <div className="aspect-video bg-black rounded-t-lg">
          {video.videoUrl ? (
            <video
              src={video.videoUrl}
              controls
              autoPlay
              className="w-full h-full rounded-t-lg"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white">
              <p>Video not available</p>
            </div>
          )}
        </div>

        {/* Video info */}
        <div className="p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            {video.metadata?.prompt || 'Video sin título'}
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            {video.metadata?.model && (
              <div className="flex flex-col">
                <span className="text-gray-500 font-medium">Modelo</span>
                <span className="text-gray-900">{video.metadata.model}</span>
              </div>
            )}

            {video.durationSeconds && (
              <div className="flex flex-col">
                <span className="text-gray-500 font-medium">Duración</span>
                <span className="text-gray-900">{video.durationSeconds}s</span>
              </div>
            )}

            {video.fileSizeMB && (
              <div className="flex flex-col">
                <span className="text-gray-500 font-medium">Tamaño</span>
                <span className="text-gray-900">{video.fileSizeMB} MB</span>
              </div>
            )}

            {video.resolution && (
              <div className="flex flex-col">
                <span className="text-gray-500 font-medium">Resolución</span>
                <span className="text-gray-900">{video.resolution}</span>
              </div>
            )}

            {video.status && (
              <div className="flex flex-col">
                <span className="text-gray-500 font-medium">Estado</span>
                <span className="text-gray-900 capitalize">{video.status}</span>
              </div>
            )}

            {video.createdAt && (
              <div className="flex flex-col">
                <span className="text-gray-500 font-medium">Creado</span>
                <span className="text-gray-900">{new Date(video.createdAt).toLocaleDateString()}</span>
              </div>
            )}
          </div>

          {video.youtubeUrl && (
            <div className="mt-4">
              <a
                href={video.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center text-primary-600 hover:text-primary-700"
              >
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                </svg>
                View on YouTube
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
