class ApiClient {
  constructor() {
    this.baseURL = '/api';
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      credentials: 'include', // Important for cookies
    };

    try {
      const response = await fetch(url, config);

      // Handle 401 Unauthorized - session expired
      // Skip redirect for profile endpoint during init
      const skipRedirect = options.skipRedirect || false;
      if (response.status === 401 && !skipRedirect) {
        // Import useAuth dynamically to avoid circular dependency
        const { useAuth } = await import('../hooks/useAuth.js');
        const logout = useAuth.getState().logout;

        // Clear auth state
        await logout();

        // Redirect to login
        window.location.href = '/login';

        throw new Error('Session expired. Please login again.');
      }

      // Check if response is JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Invalid response from server');
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Request failed');
      }

      return data;
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  }

  // Auth
  register(email, password) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  login(email, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  logout() {
    return this.request('/auth/logout', { method: 'POST' });
  }

  getMe() {
    return this.request('/auth/me');
  }

  // Users
  getProfile() {
    return this.request('/users/profile');
  }

  // Billing
  getPlans() {
    return this.request('/billing/plans');
  }

  createCheckout(planId) {
    return this.request('/billing/checkout', {
      method: 'POST',
      body: JSON.stringify({ planId }),
    });
  }

  purchaseCredits(amount) {
    return this.request('/billing/credits/purchase', {
      method: 'POST',
      body: JSON.stringify({ amount }),
    });
  }

  // Channels
  getChannels() {
    return this.request('/channels');
  }

  disconnectChannel(channelId) {
    return this.request(`/channels/${channelId}`, { method: 'DELETE' });
  }

  // Videos
  getScheduledVideos() {
    return this.request('/videos/scheduled');
  }

  generateVideo(data) {
    return this.request('/videos/generate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  scheduleVideo(data) {
    return this.request('/videos/scheduled', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  getVideoLibrary(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return this.request(`/videos/library?${queryString}`);
  }

  getVideo(videoId) {
    return this.request(`/videos/${videoId}`);
  }

  deleteVideo(videoId) {
    return this.request(`/videos/${videoId}`, { method: 'DELETE' });
  }

  // Storage
  getStorage() {
    return this.request('/storage');
  }

  // Notifications
  getNotifications(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return this.request(`/notifications?${queryString}`);
  }

  markNotificationRead(notificationId) {
    return this.request(`/notifications/${notificationId}/read`, {
      method: 'PATCH',
    });
  }

  markAllNotificationsRead() {
    return this.request('/notifications/read-all', { method: 'POST' });
  }

  // Prompts
  improvePrompt(prompt) {
    return this.request('/prompts/improve', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    });
  }

  generateMetadata(prompt, duration) {
    return this.request('/prompts/metadata', {
      method: 'POST',
      body: JSON.stringify({ prompt, duration }),
    });
  }

  // Models
  getModels() {
    return this.request('/models');
  }
}

export const api = new ApiClient();
