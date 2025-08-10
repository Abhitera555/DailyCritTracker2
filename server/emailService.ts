import nodemailer from 'nodemailer';

// Create transporter
const createTransporter = () => {
  // For development, use Gmail SMTP
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD
    }
  });
};

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(options: EmailOptions): Promise<boolean> {
  try {
    // For development, log the email instead of sending
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
      console.log('=== EMAIL SIMULATION ===');
      console.log('To:', options.to);
      console.log('Subject:', options.subject);
      console.log('Content:', options.html);
      console.log('========================');
      return true; // Simulate successful send
    }

    const transporter = createTransporter();
    
    await transporter.sendMail({
      from: process.env.EMAIL_USER || 'noreply@criticaltracker.com',
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text || options.html.replace(/<[^>]*>/g, '') // Strip HTML for text version
    });

    console.log(`Email sent successfully to ${options.to}`);
    return true;

  } catch (error) {
    console.error('Email send error:', error);
    return false;
  }
}

// Meeting summary email function
export async function sendMeetingSummary(meetingDate: string, recipientEmails: string[]): Promise<boolean> {
  try {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto;">
        <h2 style="color: #333; border-bottom: 2px solid #007bff; padding-bottom: 10px;">
          Daily Critical Items Summary - ${meetingDate}
        </h2>
        <p>Dear Team,</p>
        <p>Please find the critical items summary for today's meeting:</p>
        <p>The meeting summary has been generated and is attached to this email.</p>
        <hr style="margin: 20px 0;">
        <p style="color: #666; font-size: 12px;">
          This email was generated automatically by the Critical Items Tracking System.
        </p>
      </div>
    `;

    return await sendEmail({
      to: recipientEmails.join(','),
      subject: `Critical Items Summary - ${meetingDate}`,
      html: html
    });

  } catch (error) {
    console.error('Meeting summary email error:', error);
    return false;
  }
}