export function VideoCard({ video, onPlay, onDelete }) {
  const getStatusBadge = () => {
    const statuses = {
      completed: { bg: 'bg-green-100', text: 'text-green-800', label: 'Published' },
      processing: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'Processing' },
      failed: { bg: 'bg-red-100', text: 'text-red-800', label: 'Failed' },
      uploading_to_youtube: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Uploading' }
    };

    const status = statuses[video.status] || statuses.processing;

    return (
      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${status.bg} ${status.text}`}>
        {status.label}
      </span>
    );
  };

  return (
    <div className="video-card">
      {/* Thumbnail */}
      <div onClick={onPlay}>
        {video.thumbnailUrl ? (
          <img
            src={video.thumbnailUrl}
            alt="Video thumbnail"
            className="video-thumbnail"
          />
        ) : (
          <div className="video-thumbnail bg-gradient-to-br from-gray-700 to-gray-900 flex items-center justify-center">
            <svg className="w-16 h-16 text-white opacity-50" fill="currentColor" viewBox="0 0 20 20">
              <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
            </svg>
          </div>
        )}

        {/* Play overlay */}
        <div className="video-card-overlay">
          <div className="w-16 h-16 bg-white bg-opacity-90 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <svg className="w-8 h-8 text-gray-900 ml-1" fill="currentColor" viewBox="0 0 20 20">
              <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Metadata */}
      <div className="p-3 bg-white">
        <div className="flex justify-between items-start mb-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {video.metadata?.prompt?.substring(0, 40)}...
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {video.fileSizeMB} MB • {video.durationSeconds}s
            </p>
          </div>
        </div>

        <div className="flex justify-between items-center">
          {getStatusBadge()}

          {video.status === 'completed' && (
            <div className="flex space-x-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  window.open(video.youtubeUrl, '_blank');
                }}
                className="text-gray-400 hover:text-red-600"
                title="View on YouTube"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                </svg>
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete();
                }}
                className="text-gray-400 hover:text-red-600"
                title="Delete"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
