import { PutObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { s3Client, BUCKET_NAME } from '../config/s3.js';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { pipeline } from 'stream';
import ffmpeg from 'fluent-ffmpeg';

const pipelineAsync = promisify(pipeline);

export const s3Service = {
  /**
   * Validate S3 connection and bucket access
   */
  async validateS3Access() {
    try {
      const command = new HeadObjectCommand({
        Bucket: BUCKET_NAME,
        Key: 'test-connection', // This will fail if bucket doesn't exist or no access
      });

      // Try to get metadata of a non-existent object
      // If bucket is accessible, we'll get NotFound (404) which is expected
      // If bucket is not accessible, we'll get Access Denied (403) or other errors
      try {
        await s3Client.send(command);
      } catch (error) {
        // 404 NotFound is expected and means bucket is accessible
        if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
          console.log('✅ S3 bucket is accessible');
          return true;
        }
        // Any other error means there's a problem
        throw error;
      }

      return true;
    } catch (error) {
      console.error('❌ S3 validation failed:', error);
      throw new Error(`S3 validation failed: ${error.message}`);
    }
  },

  /**
   * Upload a file to S3
   */
  async uploadFile(filePath, s3Key, contentType = 'video/mp4') {
    try {
      const fileStream = fs.createReadStream(filePath);
      const stats = fs.statSync(filePath);

      const upload = new Upload({
        client: s3Client,
        params: {
          Bucket: BUCKET_NAME,
          Key: s3Key,
          Body: fileStream,
          ContentType: contentType,
        },
      });

      upload.on('httpUploadProgress', (progress) => {
        const percent = ((progress.loaded / progress.total) * 100).toFixed(2);
        console.log(`Upload progress: ${percent}%`);
      });

      await upload.done();

      return {
        s3Key,
        sizeBytes: stats.size,
        bucket: BUCKET_NAME
      };
    } catch (error) {
      console.error('S3 upload error:', error);
      throw error;
    }
  },

  /**
   * Upload a buffer to S3 (útil para thumbnails)
   */
  async uploadBuffer(buffer, s3Key, contentType = 'image/jpeg') {
    try {
      const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: s3Key,
        Body: buffer,
        ContentType: contentType,
      });

      await s3Client.send(command);

      return {
        s3Key,
        sizeBytes: buffer.length,
        bucket: BUCKET_NAME
      };
    } catch (error) {
      console.error('S3 buffer upload error:', error);
      throw error;
    }
  },

  /**
   * Delete a file from S3
   */
  async deleteFile(s3Key) {
    try {
      const command = new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: s3Key,
      });

      await s3Client.send(command);
      console.log(`Deleted ${s3Key} from S3`);
      return true;
    } catch (error) {
      console.error('S3 delete error:', error);
      throw error;
    }
  },

  /**
   * Get file metadata (size, etc)
   */
  async getFileMetadata(s3Key) {
    try {
      const command = new HeadObjectCommand({
        Bucket: BUCKET_NAME,
        Key: s3Key,
      });

      const response = await s3Client.send(command);

      return {
        size: response.ContentLength,
        contentType: response.ContentType,
        lastModified: response.LastModified,
      };
    } catch (error) {
      console.error('S3 metadata error:', error);
      throw error;
    }
  },

  /**
   * Generate a presigned URL for temporary access
   */
  async getPresignedUrl(s3Key, expiresIn = 3600) {
    try {
      const command = new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: s3Key,
      });

      const url = await getSignedUrl(s3Client, command, { expiresIn });
      return url;
    } catch (error) {
      console.error('S3 presigned URL error:', error);
      throw error;
    }
  },

  /**
   * Generate a public URL for objects in public buckets
   * For Tigris/R2, the format is: https://<bucket-name>.fly.storage.tigris.dev/<key>
   */
  getPublicUrl(s3Key) {
    // Extract the endpoint base URL (e.g., fly.storage.tigris.dev)
    const endpoint = process.env.TIGRIS_ENDPOINT || 'https://fly.storage.tigris.dev';

    // Remove https:// if present
    const baseUrl = endpoint.replace(/^https?:\/\//, '');

    // Construct public URL
    const publicUrl = `https://${BUCKET_NAME}.${baseUrl}/${s3Key}`;

    return publicUrl;
  },

  /**
   * Download file from S3 to local path
   */
  async downloadFile(s3Key, destPath) {
    try {
      const command = new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: s3Key,
      });

      const response = await s3Client.send(command);
      const writeStream = fs.createWriteStream(destPath);

      await pipelineAsync(response.Body, writeStream);

      console.log(`Downloaded ${s3Key} to ${destPath}`);
      return destPath;
    } catch (error) {
      console.error('S3 download error:', error);
      throw error;
    }
  },

  /**
   * Generate thumbnail from video using FFmpeg
   */
  async generateThumbnail(videoPath, outputPath, timestamp = '00:00:01') {
    return new Promise((resolve, reject) => {
      ffmpeg(videoPath)
        .screenshots({
          timestamps: [timestamp],
          filename: path.basename(outputPath),
          folder: path.dirname(outputPath),
          size: '1080x1920', // Vertical video (TikTok style)
        })
        .on('end', () => {
          console.log('Thumbnail generated:', outputPath);
          resolve(outputPath);
        })
        .on('error', (err) => {
          console.error('FFmpeg error:', err);
          reject(err);
        });
    });
  },

  /**
   * Get video duration and resolution using FFmpeg
   */
  async getVideoMetadata(videoPath) {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(videoPath, (err, metadata) => {
        if (err) {
          reject(err);
          return;
        }

        const videoStream = metadata.streams.find(s => s.codec_type === 'video');

        resolve({
          duration: metadata.format.duration,
          size: metadata.format.size,
          resolution: videoStream ? `${videoStream.width}x${videoStream.height}` : null,
          codec: videoStream?.codec_name,
        });
      });
    });
  },

  /**
   * Complete workflow: Upload video + generate & upload thumbnail
   */
  async uploadVideoWithThumbnail(videoPath, userId, videoId) {
    try {
      const videoKey = `sora-videos/${userId}/${videoId}.mp4`;
      const thumbnailKey = `sora-thumbnails/${userId}/${videoId}.jpg`;
      const tempThumbnailPath = `/tmp/${videoId}-thumb.jpg`;

      // Get video metadata
      const videoMetadata = await this.getVideoMetadata(videoPath);

      // Upload video to S3
      const videoUpload = await this.uploadFile(videoPath, videoKey, 'video/mp4');

      // Generate thumbnail
      await this.generateThumbnail(videoPath, tempThumbnailPath);

      // Upload thumbnail to S3
      const thumbnailBuffer = fs.readFileSync(tempThumbnailPath);
      await this.uploadBuffer(thumbnailBuffer, thumbnailKey, 'image/jpeg');

      // Clean up temp thumbnail
      fs.unlinkSync(tempThumbnailPath);

      // Generate presigned URLs
      const videoUrl = await this.getPresignedUrl(videoKey, 86400); // 24h
      const thumbnailUrl = await this.getPresignedUrl(thumbnailKey, 86400);

      return {
        videoKey,
        thumbnailKey,
        videoUrl,
        thumbnailUrl,
        sizeBytes: videoUpload.sizeBytes,
        duration: videoMetadata.duration,
        resolution: videoMetadata.resolution,
      };
    } catch (error) {
      console.error('Upload workflow error:', error);
      throw error;
    }
  },
};
