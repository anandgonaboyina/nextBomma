require('dotenv').config();
const express = require('express');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/user');
const protect = require('../middleware/authMiddleware');
const sendOtpEmail = require("../utils/sendEmail")
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const Otp = require('../models/Otp');
const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Helper to sign JWT
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// 1A. VALIDATE DETAILS & SEND REGISTRATION OTP - POST /api/users/register/send-otp
router.post('/register/send-otp', async (req, res) => {
  try {
    const username = req.body.username?.trim();
    const email = req.body.email?.toLowerCase().trim();
    const { password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Username, email, and password are required' });
    }

    // Check if email or username is already registered before sending an OTP
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'Email or username already in use' });
    }

    // Run Mongoose schema validation (username & password rules) before emailing OTP
    const tempUser = new User({ username, email, password });
    await tempUser.validate();

    // Generate & store hashed 6-digit OTP (expires in 5 mins via Otp TTL index)
    const otp = crypto.randomInt(100000, 999999).toString();
    const otpHash = await bcrypt.hash(otp, 10);

    await Otp.deleteMany({ email });
    await Otp.create({ email, otpHash });

    await sendOtpEmail(email, otp);

    res.status(200).json({ message: 'Verification OTP sent to your email' });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to send verification OTP' });
  }
});

// 1B. VERIFY OTP & CREATE USER - POST /api/users/register
router.post('/register', async (req, res) => {
  try {
    const username = req.body.username?.trim();
    const email = req.body.email?.toLowerCase().trim();
    const { password, otp } = req.body;

    if (!username || !email || !password || !otp) {
      return res.status(400).json({ message: 'All fields including OTP are required' });
    }

    // Verify OTP exists and has not expired
    const record = await Otp.findOne({ email });
    if (!record) {
      return res.status(400).json({ message: 'OTP expired or not requested. Please resend.' });
    }

    const isOtpValid = await bcrypt.compare(String(otp).trim(), record.otpHash);
    if (!isOtpValid) {
      return res.status(400).json({ message: 'Invalid OTP code' });
    }

    // Double-check uniqueness right before insert
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'Email or username already in use' });
    }

    // Create verified user (pre-save hook hashes password)
    const user = await User.create({ username, email, password });

    // Remove OTP so it cannot be reused
    await Otp.deleteMany({ email });

    res.status(201).json({
      token: generateToken(user._id),
      user: { id: user._id, username: user.username, email: user.email },
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 2. LOGIN USER - POST /api/users/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email?.toLowerCase().trim() });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.status(200).json({
      token: generateToken(user._id),
      user: { id: user._id, username: user.username, email: user.email },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. GOOGLE LOGIN STEP 1 (Check Existing vs. First-Time User) - POST /api/users/google
router.post('/google', async (req, res) => {

  if (!process.env.GOOGLE_CLIENT_ID) {
  return res.status(503).json({ message: 'Google login not configured yet' });
}
  try {
    const { idToken } = req.body;
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const { email, sub: googleId, name } = ticket.getPayload();

    const user = await User.findOne({ email });

    if (user) {
      // Link googleId if user originally registered with email/password
      if (!user.googleId) {
        user.googleId = googleId;
        await user.save({ validateBeforeSave: false });
      }

      return res.status(200).json({
        needsSetup: false,
        token: generateToken(user._id),
        user: { id: user._id, username: user.username, email: user.email },
      });
    }

    // First-time Google user: tell frontend to prompt for username + password
    return res.status(200).json({
      needsSetup: true,
      email,
      suggestedUsername: name ? name.replace(/\s+/g, '').toLowerCase() : '',
    });
  } catch (err) {
    res.status(401).json({ message: 'Google authentication failed' });
  }
});

// 4. GOOGLE LOGIN STEP 2 (Complete First-Time Registration) - POST /api/users/google/complete
router.post('/google/complete', async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) {
  return res.status(503).json({ message: 'Google login not configured yet' });
}
  try {
    const { idToken, username, password } = req.body;
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const { email, sub: googleId } = ticket.getPayload();

    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'Email or username already taken' });
    }

    // Runs your full Mongoose password & username validation + bcrypt hashing
    const user = await User.create({ username, email, password, googleId });

    res.status(201).json({
      token: generateToken(user._id),
      user: { id: user._id, username: user.username, email: user.email },
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 5. CHANGE PASSWORD (Protected) - PUT /api/users/change-password
router.put('/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    // Assign and call .save() so Mongoose runs regex validation + pre('save') hash
    user.password = newPassword;
    await user.save();

    res.status(200).json({ message: 'Password updated successfully' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// GENERATE & SEND OTP - POST /api/users/send-otp
router.post('/send-otp', async (req, res) => {
  try {
    const email = req.body.email?.toLowerCase().trim();
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const otp = crypto.randomInt(100000, 999999).toString();
    const otpHash = await bcrypt.hash(otp, 10);

    await Otp.deleteMany({ email });
    await Otp.create({ email, otpHash });

    await sendOtpEmail(email, otp);

    res.status(200).json({ message: 'OTP sent to your email' });
  } catch (err) {
    console.error('OTP Email Error:', err);
    res.status(500).json({ message: 'Failed to send OTP email' });
  }
});

// VERIFY OTP - POST /api/users/verify-otp
router.post('/verify-otp', async (req, res) => {
  try {
    const email = req.body.email?.toLowerCase().trim();
    const { otp } = req.body;

    const record = await Otp.findOne({ email });
    if (!record) {
      return res.status(400).json({ message: 'OTP expired or not found' });
    }

    const isValid = await bcrypt.compare(String(otp), record.otpHash);
    if (!isValid) {
      return res.status(400).json({ message: 'Invalid OTP' });
    }

    await Otp.deleteMany({ email });

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(200).json({
        needsSetup: false,
        token: generateToken(existingUser._id),
        user: {
          id: existingUser._id,
          username: existingUser.username,
          email: existingUser.email,
        },
      });
    }

    // New email: issue a 10-minute setup token so they can choose username + password
    const setupToken = jwt.sign(
      { email, purpose: 'otp_setup' },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    return res.status(200).json({
      needsSetup: true,
      email,
      setupToken,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// COMPLETE NEW USER REGISTRATION AFTER OTP - POST /api/users/otp/complete
router.post('/otp/complete', async (req, res) => {
  try {
    const { setupToken, username, password } = req.body;

    const decoded = jwt.verify(setupToken, process.env.JWT_SECRET);
    if (decoded.purpose !== 'otp_setup') {
      return res.status(401).json({ message: 'Invalid setup token' });
    }

    const email = decoded.email;
    const existingUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existingUser) {
      return res.status(400).json({ message: 'Email or username already taken' });
    }

    const user = await User.create({ username, email, password });

    res.status(201).json({
      token: generateToken(user._id),
      user: { id: user._id, username: user.username, email: user.email },
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});


module.exports = router;