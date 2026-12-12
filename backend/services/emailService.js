const nodemailer = require('nodemailer');

// 1. Check for Gmail or Generic SMTP (Nodemailer - 100% Free, sends to anyone)
const gmailUser = (process.env.GMAIL_USER || process.env.EMAIL_USER || '').trim();
const gmailPass = (process.env.GMAIL_APP_PASSWORD || process.env.EMAIL_PASS || '').trim().replace(/\s+/g, '');

const smtpHost = (process.env.SMTP_HOST || '').trim();
const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
const smtpUser = (process.env.SMTP_USER || '').trim();
const smtpPass = (process.env.SMTP_PASS || '').trim();

let activeProvider = 'console';
let smtpTransporter = null;

if (gmailUser && gmailPass) {
  smtpTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: gmailUser,
      pass: gmailPass
    }
  });
  activeProvider = 'gmail';
  console.log(`✉️ Email Service initialized: Gmail SMTP (${gmailUser}).`);
} else if (smtpHost && smtpUser && smtpPass) {
  smtpTransporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass
    }
  });
  activeProvider = 'smtp';
  console.log(`✉️ Email Service initialized: Custom SMTP (${smtpHost}:${smtpPort}).`);
} else {
  console.log('✉️ Email Service running in Mock/Console Preview Mode.');
}

/**
 * Base email sending utility
 */
async function sendEmail({ to, subject, html, text }) {
  const fromName = 'LawWise Legal Consultation';
  const configuredFrom = (process.env.EMAIL_FROM || process.env.SENDER_EMAIL || '').trim();

  // Mode 1: Gmail SMTP or Custom SMTP (Nodemailer)
  if (smtpTransporter && (activeProvider === 'gmail' || activeProvider === 'smtp')) {
    try {
      const sender = gmailUser || configuredFrom;
      const info = await smtpTransporter.sendMail({
        from: `"${fromName}" <${sender}>`,
        to,
        subject,
        text: text || (html ? html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : ''),
        html
      });
      console.log(`✅ [${activeProvider.toUpperCase()}] Email successfully delivered to ${to} (MessageId: ${info.messageId})`);
      return { success: true, messageId: info.messageId, provider: activeProvider };
    } catch (error) {
      console.error(`❌ [${activeProvider.toUpperCase()}] Error delivering email to ${to}:`, error.message);
      return { success: false, error: error.message, provider: activeProvider };
    }
  }

  // Mode 2: Console / Mock Preview
  const displayFrom = gmailUser || configuredFrom || 'notifications@lawwise.io';
  console.log('\n=================== MOCK EMAIL PREVIEW (CONSOLE MODE) ===================');
  console.log(`From:     "${fromName}" <${displayFrom}>`);
  console.log(`To:       ${to}`);
  console.log(`Subject:  ${subject}`);
  console.log('------------------------------ BODY ------------------------------');
  console.log(text || (html ? html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : ''));
  console.log('=========================================================================\n');
  return { success: true, id: 'mock-email-' + Date.now(), provider: 'console' };
}

/**
 * Send a test email to verify credentials
 */
async function sendTestEmail(toEmail) {
  const subject = '⚖️ LawWise Email Service Test - Verification Successful';
  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
      <div style="text-align: center; margin-bottom: 25px;">
        <h1 style="color: #0f766e; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.025em;">LawWise</h1>
        <p style="color: #64748b; margin: 5px 0 0 0; font-size: 14px;">Digital Legal Consultation Platform</p>
      </div>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-bottom: 25px;" />
      <h2 style="color: #0f172a; font-size: 18px; font-weight: 700; margin-top: 0; margin-bottom: 10px;">Email System Test Successful!</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
        Hello, this is a test notification confirming that the LawWise email dispatch system is operational.
      </p>
      <div style="background-color: #f0fdfa; border-left: 4px solid #0f766e; padding: 15px 20px; border-radius: 6px; margin: 20px 0; font-size: 14px; line-height: 1.5; color: #134e4a;">
        <strong>Active Provider:</strong> ${activeProvider.toUpperCase()}<br/>
        <strong>Recipient:</strong> ${toEmail}<br/>
        <strong>Dispatched At:</strong> ${new Date().toLocaleString()}
      </div>
      <p style="font-size: 13px; color: #64748b; margin-bottom: 0;">
        All legal consultation booking confirmations, payment receipts, cancellation notices, and attorney approvals are working.
      </p>
    </div>
  `;
  return await sendEmail({ to: toEmail, subject, html });
}

/**
 * Send welcome email on registration (signup)
 */
async function sendSignupNotification(email, name, role) {
  let roleText = '';
  let dashboardInstructions = '';

  if (role === 'admin') {
    roleText = 'an Administrator';
    dashboardInstructions = 'You can now log in to review lawyer registrations, manage system settings, and coordinate legal consultations.';
  } else if (role === 'lawyer') {
    roleText = 'a Legal Practitioner / Advocate';
    dashboardInstructions = 'Your profile is currently <strong>pending admin approval</strong>. You will receive an email as soon as our administrators verify your Bar Council registration. Once approved, you can set your availability and host digital consultations.';
  } else {
    roleText = 'a Client';
    dashboardInstructions = 'You can now browse qualified advocates, book consultation slots, complete secure payments, and connect via chat consultations directly from your client dashboard.';
  }

  const subject = `Welcome to LawWise, ${name}!`;
  const text = `Welcome to LawWise, ${name}! Your account has been registered successfully as ${role === 'lawyer' ? 'a lawyer (pending approval)' : role}.\n\nInstructions: ${dashboardInstructions}`;

  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
      <div style="text-align: center; margin-bottom: 25px;">
        <h1 style="color: #1e3a8a; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.025em;">LawWise</h1>
        <p style="color: #64748b; margin: 5px 0 0 0; font-size: 14px;">Your Digital Legal Consultation Platform</p>
      </div>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-bottom: 25px;" />
      <h2 style="color: #0f172a; font-size: 20px; font-weight: 600; margin-top: 0; margin-bottom: 10px;">Account Created Successfully</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
        Hello <strong>${name}</strong>,
      </p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
        Thank you for joining LawWise! Your profile has been created as <strong>${roleText}</strong>.
      </p>
      <div style="background-color: #f8fafc; border-left: 4px solid #1e3a8a; padding: 15px 20px; border-radius: 6px; margin: 20px 0; font-size: 14px; line-height: 1.5; color: #475569;">
        ${dashboardInstructions}
      </div>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 25px;">
        If you have any questions or need support getting started, feel free to contact our support team.
      </p>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-top: 25px; margin-bottom: 15px;" />
      <p style="font-size: 12px; text-align: center; color: #94a3b8; margin: 0;">
        This email was sent to ${email} because you signed up on LawWise.<br/>
        &copy; 2026 LawWise Inc. All rights reserved.
      </p>
    </div>
  `;

  await sendEmail({ to: email, subject, html, text });
}

/**
 * Send security alert email on login
 */
async function sendLoginNotification(email, name, role) {
  const loginTime = new Date().toLocaleString('en-US', { timeZone: 'UTC' }) + ' UTC';
  const subject = `LawWise: New Login Detected`;
  const text = `Hello ${name},\n\nWe detected a new login to your LawWise ${role} account on ${loginTime}.\n\nIf this was not you, please secure your account by changing your password immediately.`;

  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
      <div style="text-align: center; margin-bottom: 25px;">
        <h1 style="color: #1e3a8a; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.025em;">LawWise</h1>
      </div>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-bottom: 25px;" />
      <h2 style="color: #0f172a; font-size: 18px; font-weight: 600; margin-top: 0; margin-bottom: 10px;">Security Notification: New Login</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
        Hello <strong>${name}</strong>,
      </p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
        This email is to notify you that your LawWise <strong>${role}</strong> account was accessed on <strong>${loginTime}</strong>.
      </p>
      <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 15px 20px; border-radius: 6px; margin: 20px 0; font-size: 14px; line-height: 1.5; color: #b45309;">
        <strong>If this was you:</strong> You can safely ignore this email.<br/>
        <strong>If this was NOT you:</strong> Please log in to your dashboard and change your password immediately to secure your account.
      </div>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-top: 25px; margin-bottom: 15px;" />
      <p style="font-size: 12px; text-align: center; color: #94a3b8; margin: 0;">
        This is an automated security notification. Please do not reply directly to this message.
      </p>
    </div>
  `;

  await sendEmail({ to: email, subject, html, text });
}

/**
 * Send pending approval alert to Admin when a lawyer signs up
 */
async function sendLawyerPendingApprovalNotification(adminEmail, adminName, lawyerName, practiceArea, barNumber) {
  const subject = `LawWise: Action Required - Approve Profile for Adv. ${lawyerName}`;
  const text = `Hello Admin ${adminName},\n\nA new lawyer, Adv. ${lawyerName} (${practiceArea}), has signed up on LawWise and is pending approval.\n\nBar Registration: ${barNumber}\n\nPlease log in to the admin panel to review and approve their profile.`;

  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
      <div style="text-align: center; margin-bottom: 25px;">
        <h1 style="color: #1e3a8a; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.025em;">LawWise</h1>
        <p style="color: #475569; font-weight: 500; font-size: 14px;">Administration Console</p>
      </div>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-bottom: 25px;" />
      <h2 style="color: #0f172a; font-size: 18px; font-weight: 600; margin-top: 0; margin-bottom: 15px;">Pending Lawyer Verification</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 15px;">
        Hello <strong>${adminName}</strong>,
      </p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
        A new legal practitioner has completed registration and is awaiting credentials review.
      </p>
      <div style="background-color: #f1f5f9; padding: 18px; border-radius: 8px; margin: 20px 0; font-size: 14px; line-height: 1.6; color: #1e293b;">
        <h3 style="margin-top: 0; margin-bottom: 10px; color: #0f172a; font-size: 15px;">Lawyer Details:</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 4px 0; color: #64748b; width: 35%;"><strong>Name:</strong></td>
            <td style="padding: 4px 0; color: #0f172a;">Adv. ${lawyerName}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #64748b;"><strong>Practice Area:</strong></td>
            <td style="padding: 4px 0; color: #0f172a;">${practiceArea}</td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #64748b;"><strong>Bar Registration:</strong></td>
            <td style="padding: 4px 0; color: #0f172a; font-family: monospace;">${barNumber}</td>
          </tr>
        </table>
      </div>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 25px;">
        Please log into the LawWise Admin panel and review their details to approve or reject their application.
      </p>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-top: 25px; margin-bottom: 15px;" />
      <p style="font-size: 12px; text-align: center; color: #94a3b8; margin: 0;">
        This notification was dispatched to all registered administrators.
      </p>
    </div>
  `;

  await sendEmail({ to: adminEmail, subject, html, text });
}

/**
 * Send approval confirmation email to Lawyer
 */
async function sendLawyerApprovedNotification(email, lawyerName) {
  const subject = `LawWise: Your Advocate Profile Has Been Approved!`;
  const text = `Hello Adv. ${lawyerName},\n\nWe are excited to inform you that your lawyer account has been approved by the administration.\n\nYou can now log in, configure your consulting availability slots, and start receiving consultations from clients.\n\nThank you,\nLawWise Operations Team`;

  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
      <div style="text-align: center; margin-bottom: 25px;">
        <h1 style="color: #1e3a8a; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.025em;">LawWise</h1>
      </div>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-bottom: 25px;" />
      <h2 style="color: #0f172a; font-size: 20px; font-weight: 600; margin-top: 0; margin-bottom: 10px;">Verification Successful</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
        Hello <strong>Adv. ${lawyerName}</strong>,
      </p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
        We are pleased to inform you that our administration team has verified your credentials and <strong>approved your LawWise profile</strong>.
      </p>
      <div style="background-color: #ecfdf5; border-left: 4px solid #10b981; padding: 15px 20px; border-radius: 6px; margin: 20px 0; font-size: 14px; line-height: 1.5; color: #065f46;">
        <strong>What's Next?</strong><br/>
        1. Log in to your lawyer portal dashboard.<br/>
        2. Set up your consultation availability under 'Manage Slots'.<br/>
        3. Clients can now browse your profile and book digital legal consultations!
      </div>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 25px;">
        Welcome onboard, and thank you for helping us provide quality digital legal services.
      </p>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-top: 25px; margin-bottom: 15px;" />
      <p style="font-size: 12px; text-align: center; color: #94a3b8; margin: 0;">
        This is a transactional confirmation notification.
      </p>
    </div>
  `;

  await sendEmail({ to: email, subject, html, text });
}

/**
 * Send booking and receipt email to Client
 */
async function sendClientBookingAndPaymentNotification(email, clientName, lawyerName, date, time, fee) {
  const subject = `LawWise: Booking & Payment Confirmed - Adv. ${lawyerName}`;
  const text = `Hello ${clientName},\n\nYour consultation booking and payment has been confirmed.\n\nDetails:\nLawyer: Adv. ${lawyerName}\nDate: ${date}\nTime: ${time}\nAmount Paid: INR ${fee}\n\nPlease log in to your dashboard to access the consultation room.`;

  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
      <div style="text-align: center; margin-bottom: 25px;">
        <h1 style="color: #1e3a8a; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.025em;">LawWise</h1>
      </div>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-bottom: 25px;" />
      <h2 style="color: #1e3a8a; font-size: 20px; font-weight: 600; margin-top: 0; margin-bottom: 10px;">Booking & Payment Confirmed</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 15px;">
        Hello <strong>${clientName}</strong>,
      </p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
        Your legal consultation has been successfully booked, and the payment transaction was completed.
      </p>
      <div style="background-color: #f8fafc; padding: 18px; border-radius: 8px; margin: 20px 0; font-size: 14px; line-height: 1.6; color: #1e293b;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 6px 0; color: #64748b; width: 35%;"><strong>Counsel:</strong></td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">Adv. ${lawyerName}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;"><strong>Date:</strong></td>
            <td style="padding: 6px 0; color: #0f172a;">${date}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;"><strong>Time:</strong></td>
            <td style="padding: 6px 0; color: #0f172a;">${time} (30 mins)</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;"><strong>Amount Paid:</strong></td>
            <td style="padding: 6px 0; color: #1e3a8a; font-weight: 600;">INR ${fee}.00</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;"><strong>Status:</strong></td>
            <td style="padding: 6px 0; color: #10b981; font-weight: 600;">Paid & Confirmed</td>
          </tr>
        </table>
      </div>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 25px;">
        Please log into the client dashboard to join the consultation room when your slot starts.
      </p>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-top: 25px; margin-bottom: 15px;" />
      <p style="font-size: 12px; text-align: center; color: #94a3b8; margin: 0;">
        Thank you for booking with LawWise.
      </p>
    </div>
  `;

  await sendEmail({ to: email, subject, html, text });
}

/**
 * Send booking notification and payment credit email to Lawyer
 */
async function sendLawyerBookingAndPaymentNotification(email, lawyerName, clientName, date, time, fee) {
  const subject = `LawWise: New Booking & Consultation Credit - ${clientName}`;
  const text = `Hello Adv. ${lawyerName},\n\nA client, ${clientName}, has booked a consultation slot with you.\n\nDetails:\nClient: ${clientName}\nDate: ${date}\nTime: ${time}\nEarnings Credited: INR ${fee}\n\nPlease be ready to join the consultation room in your dashboard at the scheduled time.`;

  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1e293b;">
      <div style="text-align: center; margin-bottom: 25px;">
        <h1 style="color: #1e3a8a; margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.025em;">LawWise</h1>
      </div>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-bottom: 25px;" />
      <h2 style="color: #0f172a; font-size: 20px; font-weight: 600; margin-top: 0; margin-bottom: 10px;">New Consultation Booked</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 15px;">
        Hello <strong>Adv. ${lawyerName}</strong>,
      </p>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 20px;">
        A new client has scheduled a consultation with you and completed the payment.
      </p>
      <div style="background-color: #f8fafc; padding: 18px; border-radius: 8px; margin: 20px 0; font-size: 14px; line-height: 1.6; color: #1e293b;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 6px 0; color: #64748b; width: 35%;"><strong>Client:</strong></td>
            <td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${clientName}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;"><strong>Date:</strong></td>
            <td style="padding: 6px 0; color: #0f172a;">${date}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;"><strong>Time:</strong></td>
            <td style="padding: 6px 0; color: #0f172a;">${time} (30 mins)</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;"><strong>Earnings:</strong></td>
            <td style="padding: 6px 0; color: #1e3a8a; font-weight: 600;">INR ${fee}.00</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748b;"><strong>Payment Status:</strong></td>
            <td style="padding: 6px 0; color: #10b981; font-weight: 600;">Credited (Held for Completion)</td>
          </tr>
        </table>
      </div>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 25px;">
        Please open your lawyer dashboard to connect with the client when the slot begins.
      </p>
      <hr style="border: none; border-top: 1px solid #f1f5f9; margin-top: 25px; margin-bottom: 15px;" />
      <p style="font-size: 12px; text-align: center; color: #94a3b8; margin: 0;">
        Thank you for partner consulting with LawWise.
      </p>
    </div>
  `;

  await sendEmail({ to: email, subject, html, text });
}

/**
 * Send cancellation & refund email
 */
async function sendCancellationNotification(email, recipientName, lawyerName, date, time, reason = '', refunded = false) {
  const subject = refunded ? 'LawWise: Consultation Cancelled & Refund Initiated' : 'LawWise: Consultation Cancelled';
  const refundStatusText = refunded
    ? 'A full refund has been initiated to your original payment method. It may take 5-7 business days to reflect.'
    : 'If you paid for this consultation, please contact support or check your dashboard for refund details.';

  const text = `Hello ${recipientName},\n\nYour consultation with Adv. ${lawyerName} on ${date} at ${time} has been cancelled.\nReason: ${reason || 'Not specified'}\n\n${refundStatusText}\n\nBest regards,\nLawWise Support Team`;

  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #ffffff; color: #1e293b;">
      <h2 style="color: #ef4444; font-size: 20px; font-weight: 600; margin-top: 0;">Consultation Cancelled</h2>
      <p>Hello <strong>${recipientName}</strong>,</p>
      <p>We regret to inform you that your consultation with <strong>Adv. ${lawyerName}</strong> has been cancelled.</p>
      <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; border-radius: 6px; margin: 20px 0; font-size: 14px; color: #991b1b;">
        <p style="margin: 5px 0;"><strong>Date:</strong> ${date}</p>
        <p style="margin: 5px 0;"><strong>Time:</strong> ${time}</p>
        <p style="margin: 5px 0;"><strong>Reason:</strong> ${reason || 'Cancelled by practitioner'}</p>
      </div>
      <p><strong>Refund Status:</strong> ${refundStatusText}</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
      <p style="font-size: 12px; color: #64748b;">This is a system generated email. Please do not reply directly.</p>
    </div>
  `;

  await sendEmail({ to: email, subject, html, text });
}

/**
 * Send digital legal opinion ready email
 */
async function sendLegalOpinionReadyNotification(email, clientName, lawyerName) {
  const subject = 'LawWise: Digital Legal Opinion Ready';
  const text = `Hello ${clientName},\n\nAdv. ${lawyerName} has issued your digital legal opinion.\n\nYou can view the summary and download the PDF from your booking history on the LawWise portal.\n\nBest regards,\nLawWise Support Team`;

  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #ffffff; color: #1e293b;">
      <h2 style="color: #1e3a8a; font-size: 20px; font-weight: 600; margin-top: 0;">Legal Opinion Issued</h2>
      <p>Hello <strong>${clientName}</strong>,</p>
      <p>Your digital legal opinion has been successfully generated by <strong>Adv. ${lawyerName}</strong>.</p>
      <p>Please log in to your client dashboard, head to the consultation history section, and download your digital legal opinion PDF.</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
      <p style="font-size: 12px; color: #64748b;">This is a system generated email. Please do not reply directly.</p>
    </div>
  `;

  await sendEmail({ to: email, subject, html, text });
}

/**
 * Send new appointment booking notification to Lawyer
 */
async function sendNewAppointmentNotification(email, lawyerName, clientName, dateTime, caseDescription) {
  const subject = `LawWise: New Consultation Request from ${clientName}`;
  const text = `Hello Adv. ${lawyerName},\n\n${clientName} has booked a consultation slot with you for ${dateTime}.\n\nCase Description: ${caseDescription}\n\nPlease log in to your LawWise dashboard to review and accept the consultation.`;
  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #ffffff; color: #1e293b;">
      <h2 style="color: #1e3a8a; font-size: 20px; font-weight: 600; margin-top: 0;">New Consultation Booking</h2>
      <p>Hello <strong>Adv. ${lawyerName}</strong>,</p>
      <p><strong>${clientName}</strong> has requested a consultation slot with you.</p>
      <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin: 16px 0; font-size: 14px;">
        <p style="margin: 4px 0;"><strong>Schedule:</strong> ${dateTime}</p>
        <p style="margin: 4px 0;"><strong>Case Brief:</strong> ${caseDescription}</p>
      </div>
      <p>Please log in to your advocate dashboard to manage this consultation.</p>
    </div>
  `;
  return await sendEmail({ to: email, subject, html, text });
}

/**
 * Send appointment status update email to Client
 */
async function sendAppointmentStatusUpdate(email, clientName, lawyerName, status, dateTime) {
  const subject = `LawWise: Consultation ${status.charAt(0).toUpperCase() + status.slice(1)} - Adv. ${lawyerName}`;
  const text = `Hello ${clientName},\n\nYour consultation with Adv. ${lawyerName} (${dateTime}) has been marked as: ${status}.\n\nPlease log in to your LawWise dashboard for details.`;
  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #ffffff; color: #1e293b;">
      <h2 style="color: #1e3a8a; font-size: 20px; font-weight: 600; margin-top: 0;">Consultation Status Updated</h2>
      <p>Hello <strong>${clientName}</strong>,</p>
      <p>Your consultation with <strong>Adv. ${lawyerName}</strong> (${dateTime}) is now <strong>${status.toUpperCase()}</strong>.</p>
      <p>Log in to your LawWise dashboard to view details or join the consultation room.</p>
    </div>
  `;
  return await sendEmail({ to: email, subject, html, text });
}

/**
 * Send payment confirmation email to Client
 */
async function sendPaymentConfirmation(email, clientName, lawyerName, fee, paymentId) {
  const subject = `LawWise: Payment Confirmed (INR ${fee}) - Adv. ${lawyerName}`;
  const text = `Hello ${clientName},\n\nYour payment of INR ${fee} for consultation with Adv. ${lawyerName} is confirmed.\nPayment Reference: ${paymentId}\n\nThank you for using LawWise.`;
  const html = `
    <div style="font-family: 'Inter', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #ffffff; color: #1e293b;">
      <h2 style="color: #10b981; font-size: 20px; font-weight: 600; margin-top: 0;">Payment Confirmed</h2>
      <p>Hello <strong>${clientName}</strong>,</p>
      <p>We have received your payment of <strong>INR ${fee}</strong> for your consultation with <strong>Adv. ${lawyerName}</strong>.</p>
      <p style="font-size: 14px; color: #475569;"><strong>Payment ID:</strong> ${paymentId}</p>
    </div>
  `;
  return await sendEmail({ to: email, subject, html, text });
}

/**
 * Alias for sendLegalOpinionReadyNotification used by appointmentRoutes
 */
async function sendLegalOpinionEmail(email, clientName, lawyerName) {
  return await sendLegalOpinionReadyNotification(email, clientName, lawyerName);
}

module.exports = {
  sendSignupNotification,
  sendLoginNotification,
  sendLawyerPendingApprovalNotification,
  sendLawyerApprovedNotification,
  sendClientBookingAndPaymentNotification,
  sendLawyerBookingAndPaymentNotification,
  sendCancellationNotification,
  sendLegalOpinionReadyNotification,
  sendLegalOpinionEmail,
  sendNewAppointmentNotification,
  sendAppointmentStatusUpdate,
  sendPaymentConfirmation,
  sendTestEmail,
  sendEmail,
  getActiveProvider: () => activeProvider
};
