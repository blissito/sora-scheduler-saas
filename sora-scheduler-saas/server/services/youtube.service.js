import { google } from 'googleapis';
import fs from 'fs';
import YoutubeChannel from '../models/YoutubeChannel.js';

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

const youtube = google.youtube('v3');

export const youtubeService = {
  /**
   * Generate OAuth2 URL for user authorization
   */
  getAuthUrl(userId) {
    const scopes = [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube.readonly',
    ];

    const url = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      state: userId, // Pass userId in state to identify user on callback
      prompt: 'consent', // Force consent to get refresh token
    });

    return url;
  },

  /**
   * Handle OAuth callback and save tokens
   */
  async handleCallback(code, userId) {
    try {
      // Exchange code for tokens
      const { tokens } = await oauth2Client.getToken(code);

      oauth2Client.setCredentials(tokens);

      // Get channel info
      const channelResponse = await youtube.channels.list({
        auth: oauth2Client,
        part: ['snippet', 'contentDetails'],
        mine: true,
      });

      if (!channelResponse.data.items || channelResponse.data.items.length === 0) {
        throw new Error('No YouTube channel found');
      }

      const channelData = channelResponse.data.items[0];

      // Check if channel already exists
      let channel = await YoutubeChannel.findOne({
        userId,
        channelId: channelData.id,
      });

      if (!channel) {
        channel = new YoutubeChannel({
          userId,
          channelId: channelData.id,
          channelName: channelData.snippet.title,
          channelThumbnail: channelData.snippet.thumbnails?.default?.url,
        });
      }

      // Save encrypted tokens
      channel.setAccessToken(tokens.access_token);
      if (tokens.refresh_token) {
        channel.setRefreshToken(tokens.refresh_token);
      }
      channel.tokenExpiry = tokens.expiry_date ? new Date(tokens.expiry_date) : null;
      channel.isActive = true;
      channel.connectedAt = new Date();

      await channel.save();

      return channel;
    } catch (error) {
      console.error('OAuth callback error:', error);
      throw error;
    }
  },

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(channel) {
    try {
      const refreshToken = channel.getRefreshToken();

      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      oauth2Client.setCredentials({
        refresh_token: refreshToken,
      });

      const { credentials } = await oauth2Client.refreshAccessToken();

      // Update tokens
      channel.setAccessToken(credentials.access_token);
      channel.tokenExpiry = credentials.expiry_date ? new Date(credentials.expiry_date) : null;

      await channel.save();

      return credentials.access_token;
    } catch (error) {
      console.error('Token refresh error:', error);
      throw error;
    }
  },

  /**
   * Get valid OAuth client for a channel
   */
  async getAuthClient(channel) {
    const accessToken = channel.getAccessToken();

    // Check if token is expired
    if (channel.tokenExpiry && channel.tokenExpiry < new Date()) {
      console.log('Access token expired, refreshing...');
      await this.refreshAccessToken(channel);
    }

    const client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );

    client.setCredentials({
      access_token: channel.getAccessToken(),
      refresh_token: channel.getRefreshToken(),
    });

    return client;
  },

  /**
   * Upload video to YouTube
   */
  async uploadVideo(channelId, videoPath, metadata) {
    try {
      const channel = await YoutubeChannel.findById(channelId);

      if (!channel) {
        throw new Error('Channel not found');
      }

      const auth = await this.getAuthClient(channel);

      const {
        title,
        description = '',
        tags = [],
        privacyStatus = 'public',
        categoryId = '22', // People & Blogs
      } = metadata;

      const requestBody = {
        snippet: {
          title,
          description,
          tags,
          categoryId,
        },
        status: {
          privacyStatus,
          selfDeclaredMadeForKids: false,
        },
      };

      const mediaBody = {
        body: fs.createReadStream(videoPath),
      };

      const response = await youtube.videos.insert({
        auth,
        part: ['snippet', 'status'],
        requestBody,
        media: mediaBody,
      });

      const videoId = response.data.id;
      const youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`;

      console.log(`Video uploaded successfully: ${youtubeUrl}`);

      return {
        videoId,
        youtubeUrl,
        title,
        publishedAt: response.data.snippet.publishedAt,
      };
    } catch (error) {
      console.error('YouTube upload error:', error);
      throw error;
    }
  },

  /**
   * Update video metadata
   */
  async updateVideo(channelId, videoId, updates) {
    try {
      const channel = await YoutubeChannel.findById(channelId);

      if (!channel) {
        throw new Error('Channel not found');
      }

      const auth = await this.getAuthClient(channel);

      // Get current video data
      const currentVideo = await youtube.videos.list({
        auth,
        part: ['snippet', 'status'],
        id: [videoId],
      });

      if (!currentVideo.data.items || currentVideo.data.items.length === 0) {
        throw new Error('Video not found');
      }

      const videoData = currentVideo.data.items[0];

      // Merge updates
      const requestBody = {
        id: videoId,
        snippet: {
          ...videoData.snippet,
          ...(updates.title && { title: updates.title }),
          ...(updates.description && { description: updates.description }),
          ...(updates.tags && { tags: updates.tags }),
        },
        status: {
          ...videoData.status,
          ...(updates.privacyStatus && { privacyStatus: updates.privacyStatus }),
        },
      };

      const response = await youtube.videos.update({
        auth,
        part: ['snippet', 'status'],
        requestBody,
      });

      return response.data;
    } catch (error) {
      console.error('YouTube update error:', error);
      throw error;
    }
  },

  /**
   * Delete video from YouTube
   */
  async deleteVideo(channelId, videoId) {
    try {
      const channel = await YoutubeChannel.findById(channelId);

      if (!channel) {
        throw new Error('Channel not found');
      }

      const auth = await this.getAuthClient(channel);

      await youtube.videos.delete({
        auth,
        id: videoId,
      });

      console.log(`Video deleted: ${videoId}`);
      return true;
    } catch (error) {
      console.error('YouTube delete error:', error);
      throw error;
    }
  },

  /**
   * Get channel statistics
   */
  async getChannelStats(channelId) {
    try {
      const channel = await YoutubeChannel.findById(channelId);

      if (!channel) {
        throw new Error('Channel not found');
      }

      const auth = await this.getAuthClient(channel);

      const response = await youtube.channels.list({
        auth,
        part: ['statistics', 'snippet'],
        id: [channel.channelId],
      });

      if (!response.data.items || response.data.items.length === 0) {
        throw new Error('Channel stats not found');
      }

      const stats = response.data.items[0].statistics;

      return {
        subscribers: stats.subscriberCount,
        views: stats.viewCount,
        videos: stats.videoCount,
      };
    } catch (error) {
      console.error('Get channel stats error:', error);
      throw error;
    }
  },
};
