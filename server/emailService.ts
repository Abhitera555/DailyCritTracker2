import nodemailer from "nodemailer";
import { storage } from "./storage";

interface EmailResult {
  success: boolean;
  error?: string;
}

export async function sendMeetingSummary(meetingDate: string, sentBy: string): Promise<EmailResult> {
  try {
    // Get active email recipients
    const recipients = await storage.getActiveEmailRecipients();
    
    if (recipients.length === 0) {
      return { success: false, error: "No active email recipients configured" };
    }

    // Get critical items for the meeting date
    const criticalItems = await storage.getCriticalItems({ date: meetingDate });

    // Create email content
    const subject = `Daily Critical Items Summary - ${new Date(meetingDate).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })}`;

    const totalItems = criticalItems.length;
    const completedItems = criticalItems.filter(item => item.status === 'completed').length;
    const pendingItems = criticalItems.filter(item => item.status === 'pending').length;
    const highPriorityItems = criticalItems.filter(item => ['high', 'critical'].includes(item.criticalityLevel)).length;

    // Group items by lead
    const itemsByLead = criticalItems.reduce((acc, item) => {
      const lead = item.leadName || 'Unassigned';
      if (!acc[lead]) acc[lead] = [];
      acc[lead].push(item);
      return acc;
    }, {} as Record<string, typeof criticalItems>);

    // Create HTML email body
    const htmlBody = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; text-align: center; }
          .stats { display: flex; justify-content: space-around; margin: 20px 0; }
          .stat { text-align: center; padding: 15px; background: #f8f9fa; border-radius: 8px; }
          .stat-number { font-size: 24px; font-weight: bold; color: #667eea; }
          .lead-section { margin: 20px 0; padding: 15px; border-left: 4px solid #667eea; background: #f8f9fa; }
          .item { margin: 10px 0; padding: 10px; background: white; border-radius: 5px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
          .priority-high { border-left: 4px solid #dc3545; }
          .priority-critical { border-left: 4px solid #dc3545; background: #fff5f5; }
          .priority-medium { border-left: 4px solid #ffc107; }
          .priority-low { border-left: 4px solid #28a745; }
          .status-completed { background: #d4edda; }
          .status-pending { background: #fff3cd; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Daily Critical Items Summary</h1>
          <p>${new Date(meetingDate).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}</p>
        </div>

        <div class="stats">
          <div class="stat">
            <div class="stat-number">${totalItems}</div>
            <div>Total Items</div>
          </div>
          <div class="stat">
            <div class="stat-number" style="color: #28a745;">${completedItems}</div>
            <div>Completed</div>
          </div>
          <div class="stat">
            <div class="stat-number" style="color: #ffc107;">${pendingItems}</div>
            <div>Pending</div>
          </div>
          <div class="stat">
            <div class="stat-number" style="color: #dc3545;">${highPriorityItems}</div>
            <div>High Priority</div>
          </div>
        </div>

        ${Object.entries(itemsByLead).map(([lead, items]) => `
          <div class="lead-section">
            <h3>${lead} (${items.length} items)</h3>
            ${items.map(item => `
              <div class="item priority-${item.criticalityLevel} status-${item.status}">
                <h4>${item.description}</h4>
                <p><strong>Project:</strong> ${item.project?.name || 'Not specified'}</p>
                <p><strong>Status:</strong> ${item.status.charAt(0).toUpperCase() + item.status.slice(1)}</p>
                <p><strong>Priority:</strong> ${item.criticalityLevel.charAt(0).toUpperCase() + item.criticalityLevel.slice(1)}</p>
                ${item.whatIsDone ? `<p><strong>What's Done:</strong> ${item.whatIsDone}</p>` : ''}
                ${item.whatIsPending ? `<p><strong>What's Pending:</strong> ${item.whatIsPending}</p>` : ''}
                ${item.resourceRequirement ? `<p><strong>Resources:</strong> ${item.resourceRequirement}</p>` : ''}
              </div>
            `).join('')}
          </div>
        `).join('')}

        <div style="margin-top: 30px; padding: 20px; background: #f8f9fa; text-align: center; color: #666;">
          <p>This summary was automatically generated from the Daily Critical Items Tracking System.</p>
          <p>For more details, please access the system dashboard.</p>
        </div>
      </body>
      </html>
    `;

    // Create plain text version
    const textBody = `
Daily Critical Items Summary - ${new Date(meetingDate).toLocaleDateString()}

SUMMARY STATISTICS:
- Total Items: ${totalItems}
- Completed: ${completedItems}
- Pending: ${pendingItems}
- High Priority: ${highPriorityItems}

ITEMS BY LEAD:
${Object.entries(itemsByLead).map(([lead, items]) => `
${lead} (${items.length} items):
${items.map(item => `
  • ${item.description}
    Project: ${item.project?.name || 'Not specified'}
    Status: ${item.status}
    Priority: ${item.criticalityLevel}
    ${item.whatIsDone ? `Done: ${item.whatIsDone}` : ''}
    ${item.whatIsPending ? `Pending: ${item.whatIsPending}` : ''}
    ${item.resourceRequirement ? `Resources: ${item.resourceRequirement}` : ''}
`).join('')}
`).join('')}

This summary was automatically generated from the Daily Critical Items Tracking System.
    `;

    // Create email transporter (using Nodemailer with SMTP)
    const transporter = nodemailer.createTransporter({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    // Send email
    const recipientEmails = recipients.map(r => r.email);
    const recipientList = recipients.map(r => `${r.name} <${r.email}>`).join(', ');

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: recipientEmails.join(', '),
      subject,
      text: textBody,
      html: htmlBody,
    });

    // Log the email
    await storage.logEmail({
      recipients: recipientList,
      subject,
      body: htmlBody,
      sentBy,
    });

    return { success: true };

  } catch (error) {
    console.error("Error sending meeting summary email:", error);
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error occurred" 
    };
  }
}