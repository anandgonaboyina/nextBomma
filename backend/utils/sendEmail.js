const nodemailer = require('nodemailer');

const createTransporter = (port, secure) =>
  nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port,
    secure,
    family: 4, // Force IPv4 (Render containers drop IPv6 SMTP connections)
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });

const sendOtpEmail = async (to, otp) => {
  const mailOptions = {
    from: `"NextBomma" <${process.env.EMAIL_USER}>`,
    to,
    subject: `NextBomma Verification Code: ${otp}`,
    text: `Your NextBomma verification code is ${otp}. It expires in 10 minutes.`,
    html: `
      <div style="font-family:sans-serif;max-width:460px;margin:auto;padding:24px;border:1px solid #27272a;border-radius:12px;background:#09090b;color:#fafafa;">
        <h2 style="margin:0 0 12px;color:#f43f5e;">NextBomma Verification</h2>
        <p style="color:#a1a1aa;font-size:14px;">Use the 6-digit code below to verify your email address. This code expires in 10 minutes.</p>
        <div style="margin:20px 0;padding:14px;text-align:center;font-size:28px;font-weight:700;letter-spacing:6px;background:#18181b;border-radius:8px;color:#ffffff;">
          ${otp}
        </div>
        <p style="color:#71717a;font-size:12px;margin:0;">If you didn't request this code, you can safely ignore this email.</p>
      </div>
    `,
  };

  try {
    // Try SMTPS (465) over IPv4 first, fallback to STARTTLS (587)
    try {
      await createTransporter(465, true).sendMail(mailOptions);
    } catch {
      await createTransporter(587, false).sendMail(mailOptions);
    }
  } catch (err) {
    // Fallback over HTTPS (port 443) using your own Gmail Apps Script if Render blocks 465 & 587
    if (process.env.GMAIL_SCRIPT_URL) {
      const res = await fetch(process.env.GMAIL_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: process.env.EMAIL_PASS,
          to,
          subject: mailOptions.subject,
          html: mailOptions.html,
        }),
      });
      if (!res.ok) throw new Error(`Gmail relay failed: ${res.status}`);
      return;
    }
    throw err;
  }
};

module.exports = sendOtpEmail;