const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const sendOtpEmail = async (toEmail, otp) => {
  await transporter.sendMail({
    from: `"Media Watchlist" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: 'Your Verification Code',
    html: `
      <div style="font-family: sans-serif; padding: 16px;">
        <h2>Your Login & Verification Code</h2>
        <p>Use the code below to continue. It expires in <strong>5 minutes</strong>:</p>
        <h1 style="letter-spacing: 6px; color: #2563eb;">${otp}</h1>
      </div>
    `,
  });
};

module.exports = sendOtpEmail;