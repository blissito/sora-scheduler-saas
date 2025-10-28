import nodemailer from 'nodemailer';

// Create reusable transporter (skip if email not configured)
const transporter = process.env.EMAIL_HOST ? nodemailer.createTransporter({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: process.env.EMAIL_PORT == 465, // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
}) : null;

export const emailService = {
  /**
   * Send email
   */
  async sendEmail(to, subject, html) {
    try {
      const info = await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to,
        subject,
        html,
      });

      console.log(`Email sent: ${info.messageId}`);
      return info;
    } catch (error) {
      console.error('Email send error:', error);
      throw error;
    }
  },

  /**
   * Send welcome email
   */
  async sendWelcomeEmail(email) {
    const subject = 'Welcome to Sora Scheduler!';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #0ea5e9;">Welcome to Sora Scheduler!</h1>
        <p>Thank you for signing up. Your account has been created successfully.</p>
        <p>You can now:</p>
        <ul>
          <li>Connect your YouTube channels</li>
          <li>Schedule AI video generations</li>
          <li>Publish videos automatically</li>
        </ul>
        <p>Your free plan includes <strong>5 credits</strong> and <strong>5GB storage</strong> per month.</p>
        <p>
          <a href="${process.env.CLIENT_URL}" style="background-color: #0ea5e9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Get Started
          </a>
        </p>
        <p style="color: #666; font-size: 12px; margin-top: 40px;">
          Need help? Reply to this email or visit our support center.
        </p>
      </div>
    `;

    return this.sendEmail(email, subject, html);
  },

  /**
   * Send video published notification
   */
  async sendVideoPublishedEmail(email, videoData) {
    const { title, youtubeUrl, channelName } = videoData;

    const subject = '🎥 Your Video Has Been Published!';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #0ea5e9;">Video Published Successfully! 🎉</h1>
        <p>Your AI-generated video has been uploaded to YouTube.</p>

        <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h2 style="margin-top: 0; color: #374151;">${title}</h2>
          <p style="color: #666;">Channel: ${channelName}</p>
          <a href="${youtubeUrl}" style="background-color: #ff0000; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; margin-top: 10px;">
            View on YouTube
          </a>
        </div>

        <p>Your video is now live and ready to be shared with your audience!</p>

        <p style="color: #666; font-size: 12px; margin-top: 40px;">
          This is an automated notification from Sora Scheduler.
        </p>
      </div>
    `;

    return this.sendEmail(email, subject, html);
  },

  /**
   * Send video generation failed notification
   */
  async sendVideoFailedEmail(email, errorData) {
    const { prompt, errorMessage } = errorData;

    const subject = '❌ Video Generation Failed';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #ef4444;">Video Generation Failed</h1>
        <p>We encountered an error while generating your video.</p>

        <div style="background: #fee2e2; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #ef4444;">
          <h3 style="margin-top: 0; color: #991b1b;">Error Details</h3>
          <p><strong>Prompt:</strong> ${prompt}</p>
          <p><strong>Error:</strong> ${errorMessage}</p>
        </div>

        <p>Don't worry - your credits have not been deducted.</p>

        <p>Please try again or contact support if the issue persists.</p>

        <p>
          <a href="${process.env.CLIENT_URL}/schedule" style="background-color: #0ea5e9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Try Again
          </a>
        </p>
      </div>
    `;

    return this.sendEmail(email, subject, html);
  },

  /**
   * Send low credits warning
   */
  async sendLowCreditsEmail(email, creditsRemaining) {
    const subject = '⚠️ Credits Running Low';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #f59e0b;">Credits Running Low</h1>
        <p>You have <strong>${creditsRemaining} credits</strong> remaining.</p>

        <p>Purchase more credits to continue generating videos, or wait for your monthly renewal.</p>

        <p>
          <a href="${process.env.CLIENT_URL}/billing" style="background-color: #0ea5e9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Buy More Credits
          </a>
        </p>

        <p style="color: #666; font-size: 14px; margin-top: 30px;">
          Credits are priced at $1 per video generation.
        </p>
      </div>
    `;

    return this.sendEmail(email, subject, html);
  },

  /**
   * Send storage warning
   */
  async sendStorageWarningEmail(email, storageData) {
    const { usedGb, totalGb, usagePercent } = storageData;

    const subject = '💾 Storage Almost Full';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #f59e0b;">Storage Almost Full</h1>
        <p>You've used <strong>${usagePercent}%</strong> of your storage space.</p>

        <div style="background: #fef3c7; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <div style="background: #e5e7eb; height: 20px; border-radius: 10px; overflow: hidden;">
            <div style="background: #f59e0b; height: 100%; width: ${usagePercent}%;"></div>
          </div>
          <p style="margin: 10px 0 0 0; color: #92400e;">
            ${usedGb} GB / ${totalGb} GB used
          </p>
        </div>

        <p>Consider:</p>
        <ul>
          <li>Deleting old videos you no longer need</li>
          <li>Purchasing additional storage</li>
          <li>Upgrading your plan</li>
        </ul>

        <p>
          <a href="${process.env.CLIENT_URL}/library" style="background-color: #0ea5e9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; margin-right: 10px;">
            Manage Videos
          </a>
          <a href="${process.env.CLIENT_URL}/billing" style="background-color: #059669; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Buy Storage
          </a>
        </p>
      </div>
    `;

    return this.sendEmail(email, subject, html);
  },

  /**
   * Send password reset email
   */
  async sendPasswordResetEmail(email, resetToken) {
    const resetUrl = `${process.env.CLIENT_URL}/reset-password?token=${resetToken}`;

    const subject = '🔒 Reset Your Password';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #0ea5e9;">Reset Your Password</h1>
        <p>We received a request to reset your password.</p>

        <p>Click the button below to create a new password:</p>

        <p>
          <a href="${resetUrl}" style="background-color: #0ea5e9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Reset Password
          </a>
        </p>

        <p style="color: #666; font-size: 14px; margin-top: 30px;">
          This link will expire in 1 hour.
        </p>

        <p style="color: #666; font-size: 14px;">
          If you didn't request this, you can safely ignore this email.
        </p>
      </div>
    `;

    return this.sendEmail(email, subject, html);
  },

  /**
   * Send subscription updated email
   */
  async sendSubscriptionUpdatedEmail(email, subscriptionData) {
    const { planType, monthlyCredits, storageGb } = subscriptionData;

    const subject = '✨ Subscription Updated';
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #0ea5e9;">Your Subscription Has Been Updated</h1>
        <p>Your plan has been changed to <strong>${planType.toUpperCase()}</strong>.</p>

        <div style="background: #f0f9ff; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #0369a1;">New Plan Details</h3>
          <ul style="color: #374151;">
            <li>${monthlyCredits} video generations per month</li>
            <li>${storageGb} GB storage</li>
          </ul>
        </div>

        <p>Your credits have been renewed to ${monthlyCredits}.</p>

        <p>
          <a href="${process.env.CLIENT_URL}" style="background-color: #0ea5e9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Start Creating Videos
          </a>
        </p>
      </div>
    `;

    return this.sendEmail(email, subject, html);
  },
};
