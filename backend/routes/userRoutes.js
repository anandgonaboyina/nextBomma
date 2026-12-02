const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const Otp = require('../models/Otp');
const sendOtpEmail = require('../utils/sendEmail');
const protect = require('../middleware/authMiddleware');
const Media = require('../models/Media');
const sendEmail = require('../utils/sendEmail');
const mongoose = require("mongoose")
const {
  upload,
  FOLDERS,
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require('../config/cloudinary');
const {
  normalizeStringArray,
  normalizeSources,
  upsertCanonicalMedia,
  removeUserReviewFromMedia,
} = require('../utils/syncMediaEntry');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const escapeRegex = (str = '') =>
  String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// ==========================================
// 1. USERNAME AVAILABILITY CHECK
// ==========================================
router.get('/check-username', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        available: false,
        message: 'Database not connected. Check MongoDB service.',
      });
    }

    const username = String(req.query.username || '').trim();
    if (username.length < 3) {
      return res.status(200).json({
        available: false,
        message: 'Username must be at least 3 characters',
      });
    }

    const escaped = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const existing = await User.findOne({
      username: { $regex: new RegExp(`^${escaped}$`, 'i') },
    });

    if (existing) {
      return res.status(200).json({
        available: false,
        message: 'Username is already taken',
      });
    }

    return res.status(200).json({
      available: true,
      message: 'Username is available',
    });
  } catch (err) {
    console.error('Check Username Error:', err);
    res.status(500).json({
      available: false,
      message: err.message || 'Could not check username',
    });
  }
});

// ==========================================
// 2. EMAIL REGISTRATION WITH OTP VERIFICATION
// ==========================================

// Step A: Send OTP to verify new email
router.post('/register/send-otp', async (req, res) => {
  try {
    const email = req.body.email?.toLowerCase().trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        message: 'This email is already registered. Please sign in instead.',
      });
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    const otpHash = await bcrypt.hash(otp, 10);

    await Otp.deleteMany({ email });
    await Otp.create({ email, otpHash });

    await sendOtpEmail(email, otp);

    res.status(200).json({ message: '6-digit verification code sent to your email' });
  } catch (err) {
    console.error('Register Send OTP Error:', err);
    res.status(500).json({ message: 'Failed to send verification OTP' });
  }
});

// Step B: Verify OTP & issue setup token
router.post('/register/verify-otp', async (req, res) => {
  try {
    const email = req.body.email?.toLowerCase().trim();
    const otp = String(req.body.otp || '').trim();

    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and 6-digit OTP are required' });
    }

    const record = await Otp.findOne({ email });
    if (!record) {
      return res.status(400).json({ message: 'OTP expired or not requested. Please resend.' });
    }

    const isOtpValid = await bcrypt.compare(otp, record.otpHash);
    if (!isOtpValid) {
      return res.status(400).json({ message: 'Invalid OTP code' });
    }

    await Otp.deleteMany({ email });

    const setupToken = jwt.sign(
      { email, purpose: 'register_setup' },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    res.status(200).json({
      verified: true,
      email,
      setupToken,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Step C: Set unique username & password to create verified user
router.post('/register', async (req, res) => {
  try {
    const { setupToken, password } = req.body;
    const username = req.body.username?.trim();

    if (!setupToken || !username || !password) {
      return res.status(400).json({
        message: 'Verified email token, username, and password are required',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(setupToken, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({
        message: 'Email verification expired. Please verify your email again.',
      });
    }

    if (decoded.purpose !== 'register_setup' && decoded.purpose !== 'otp_setup') {
      return res.status(401).json({ message: 'Invalid verification token' });
    }

    const email = decoded.email;
    const existingUser = await User.findOne({
      $or: [
        { email },
        { username: { $regex: new RegExp(`^${escapeRegex(username)}$`, 'i') } },
      ],
    });

    if (existingUser) {
      return res.status(400).json({
        message:
          existingUser.email === email
            ? 'Email is already registered'
            : 'Username is already taken. Please choose another.',
      });
    }

    const user = await User.create({ username, email, password });

    res.status(201).json({
      token: generateToken(user._id),
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ==========================================
// 3. PASSWORD & EMAIL-OTP LOGIN
// ==========================================
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email?.toLowerCase().trim() });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.status(200).json({
      token: generateToken(user._id),
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 1. POST /api/users/otp/send
router.post('/otp/send', async (req, res) => {
  try {
    const email = req.body.email?.toLowerCase().trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    const otpHash = await bcrypt.hash(otp, 10);

    await Otp.deleteMany({ email });
    await Otp.create({ email, otpHash });

    await sendOtpEmail(email, otp);

    return res.status(200).json({ message: 'OTP sent to your email.' });
  } catch (err) {
    console.error('OTP Send Error:', err);
    return res.status(500).json({ message: err.message || 'Failed to send OTP email.' });
  }
});

// 2. POST /api/users/otp/verify
router.post('/otp/verify', async (req, res) => {
  try {
    const email = req.body.email?.toLowerCase().trim();
    const otp = String(req.body.otp || '').trim();

    if (!email || !otp) {
      return res.status(400).json({ message: 'Email and OTP are required.' });
    }

    const record = await Otp.findOne({ email });
    if (!record) {
      return res.status(400).json({ message: 'OTP expired or not found.' });
    }

    const isValid = await bcrypt.compare(otp, record.otpHash);
    if (!isValid) {
      return res.status(400).json({ message: 'Invalid OTP.' });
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
          role: existingUser.role,
          avatar: existingUser.avatar,
          preferences: existingUser.preferences,
        },
      });
    }

    const verificationToken = jwt.sign(
      { email, purpose: 'otp_setup' },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    );

    return res.status(200).json({
      needsSetup: true,
      email,
      verificationToken,
    });
  } catch (err) {
    console.error('OTP Verify Error:', err);
    return res.status(500).json({ message: err.message || 'Failed to verify OTP.' });
  }
});

// 3. POST /api/users/otp/complete 
router.post('/otp/complete', async (req, res) => {
  try {
    const { verificationToken, username, password } = req.body;
    if (!verificationToken || !username || !password) {
      return res.status(400).json({ message: 'All fields are required.' });
    }

    const decoded = jwt.verify(verificationToken, process.env.JWT_SECRET);
    if (decoded.purpose !== 'otp_setup' || !decoded.email) {
      return res.status(400).json({ message: 'Invalid or expired verification token.' });
    }

    const cleanUsername = username.trim();
    const existingUsername = await User.findOne({
      username: new RegExp(`^${cleanUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
    if (existingUsername) {
      return res.status(400).json({ message: 'Username is already taken.' });
    }

    const existingEmail = await User.findOne({ email: decoded.email });
    if (existingEmail) {
      return res.status(400).json({ message: 'Email is already registered.' });
    }

    const user = await User.create({
      username: cleanUsername,
      email: decoded.email,
      password, // hashed automatically by User pre-save hook
    });

    return res.status(201).json({
      token: generateToken(user._id),
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        preferences: user.preferences,
      },
    });
  } catch (err) {
    console.error('OTP Complete Error:', err);
    return res.status(500).json({ message: err.message || 'Registration failed.' });
  }
});

// ==========================================
// 4. GOOGLE DIRECT OAUTH (No OTP Required)
// ==========================================
router.post('/google', async (req, res) => {
  try {
    const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!clientId) {
      return res.status(503).json({ message: 'GOOGLE_CLIENT_ID is missing in backend/.env' });
    }

    const { idToken } = req.body;
    if (!idToken) {
      return res.status(400).json({ message: 'Google ID token was not received' });
    }

    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({
      idToken,
      audience: clientId,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      return res.status(401).json({ message: 'Could not read email from Google account' });
    }

    const { sub: googleId, name, picture } = payload;
    const email = payload.email.toLowerCase().trim();

    const user = await User.findOne({ email });
    if (user) {
      let dirty = false;

      if (!user.googleId) {
        user.googleId = googleId;
        dirty = true;
      }

      if (!user.avatar?.url && picture) {
        user.avatar = { url: picture, publicId: '' };
        dirty = true;
        await Media.updateMany(
          { 'reviews.user': user._id },
          { $set: { 'reviews.$[elem].avatarUrl': picture } },
          { arrayFilters: [{ 'elem.user': user._id }] }
        );
      }

      if (dirty) {
        await user.save({ validateBeforeSave: false });
      }

      return res.status(200).json({
        needsSetup: false,
        token: generateToken(user._id),
        user: {
          id: user._id,
          username: user.username,
          email: user.email,
          role: user.role,
        },
      });
    }

    return res.status(200).json({
      needsSetup: true,
      email,
      suggestedUsername: name ? name.replace(/\s+/g, '').toLowerCase() : '',
    });
  } catch (err) {
    console.error('Google Auth Error:', err.message);
    res.status(401).json({
      message: `Google authentication failed: ${err.message}`,
    });
  }
});

router.post('/google/complete', async (req, res) => {
  try {
    const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!clientId) {
      return res.status(503).json({ message: 'GOOGLE_CLIENT_ID is missing in backend/.env' });
    }

    const { idToken, password } = req.body;
    const username = String(req.body.username || '').trim();

    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({
      idToken,
      audience: clientId,
    });

    const payload = ticket.getPayload();
    const email = payload.email.toLowerCase().trim();
    const googleId = payload.sub;
    const picture = payload.picture || '';

    const existingUser = await User.findOne({
      $or: [
        { email },
        { username: { $regex: new RegExp(`^${escapeRegex(username)}$`, 'i') } },
      ],
    });
    if (existingUser) {
      return res.status(400).json({ message: 'Email or username already taken' });
    }

    const user = await User.create({
      username,
      email,
      password,
      googleId,
      avatar: { url: picture, publicId: '' },
    });

    res.status(201).json({
      token: generateToken(user._id),
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Google Complete Error:', err.message);
    res.status(400).json({ message: err.message });
  }
});

// ==========================================
// 5. CHANGE / RESET PASSWORD (Protected)
// ==========================================
router.put('/change-password', protect, async (req, res) => {
  try {
    const { newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json({ message: 'New password is required' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Triggers Mongoose schema password strength validation + bcrypt pre-save hash
    user.password = newPassword;
    await user.save();

    res.status(200).json({ message: 'Password updated successfully' });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ==========================================
// 6. PROFILE, PREFERENCES, AVATAR & WATCHLISTS
// ==========================================
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id)
      .select('-password')
      .populate('publicList.media')
      .populate('privateList.media');

    if (!user) return res.status(404).json({ message: 'User not found' });
    res.status(200).json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/settings', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const languages = normalizeStringArray(req.body.languages);
    const categories = normalizeStringArray(req.body.categories);
    const tags = normalizeStringArray(req.body.tags, true);

    user.preferences = {
      languages: languages.length > 0 ? languages : ['English'],
      categories,
      tags,
    };

    await user.save({ validateBeforeSave: false });
    res.status(200).json({
      message: 'Preferences updated',
      preferences: user.preferences,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.post('/avatar', protect, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select an image file' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const oldPublicId = user.avatar?.publicId;

    const uploaded = await uploadBufferToCloudinary(
      req.file.buffer,
      FOLDERS.USER_PROFILES
    );

    user.avatar = {
      url: uploaded.url,
      publicId: uploaded.publicId,
    };
    await user.save({ validateBeforeSave: false });

    // Backfill the new avatar URL onto all existing public reviews by this user
    await Media.updateMany(
      { 'reviews.user': user._id },
      { $set: { 'reviews.$[elem].avatarUrl': uploaded.url } },
      { arrayFilters: [{ 'elem.user': user._id }] }
    );

    if (oldPublicId && oldPublicId !== uploaded.publicId) {
      await deleteFromCloudinary(oldPublicId);
    }

    res.status(200).json({
      message: 'Profile photo updated',
      avatar: user.avatar,
    });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Avatar upload failed' });
  }
});

router.post('/watchlist', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isPublic = req.body.visibility !== 'private';
    const media = await upsertCanonicalMedia({
      user,
      payload: req.body,
      isPublic,
    });

    const entryData = {
      media: media._id,
      watchStatus: req.body.watchStatus || 'completed',
      categories: normalizeStringArray(req.body.categories),
      tags: normalizeStringArray(req.body.tags, true),
      personalRating: Number(req.body.personalRating) || 0,
      personalReview: String(req.body.personalReview || '').trim(),
      sources: normalizeSources(req.body.sources),
    };

    user.publicList = user.publicList.filter(
      (item) => String(item.media) !== String(media._id)
    );
    user.privateList = user.privateList.filter(
      (item) => String(item.media) !== String(media._id)
    );

    if (isPublic) {
      user.publicList.unshift(entryData);
    } else {
      user.privateList.unshift(entryData);
    }

    await user.save({ validateBeforeSave: false });

    const updatedUser = await User.findById(user._id)
      .select('publicList privateList')
      .populate('publicList.media')
      .populate('privateList.media');

    res.status(201).json({
      message: isPublic ? 'Added to public watchlist' : 'Saved to private watchlist',
      media,
      publicList: updatedUser.publicList,
      privateList: updatedUser.privateList,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put('/watchlist/:entryId', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { entryId } = req.params;
    let currentListName = 'publicList';
    let entry = user.publicList.id(entryId);

    if (!entry) {
      currentListName = 'privateList';
      entry = user.privateList.id(entryId);
    }
    if (!entry) {
      return res.status(404).json({ message: 'Watchlist entry not found' });
    }

    const targetVisibility =
      req.body.visibility || (currentListName === 'publicList' ? 'public' : 'private');
    const isPublic = targetVisibility === 'public';

    if (req.body.watchStatus) entry.watchStatus = req.body.watchStatus;
    if (req.body.categories !== undefined) {
      entry.categories = normalizeStringArray(req.body.categories);
    }
    if (req.body.tags !== undefined) {
      entry.tags = normalizeStringArray(req.body.tags, true);
    }
    if (req.body.personalRating !== undefined) {
      entry.personalRating = Number(req.body.personalRating) || 0;
    }
    if (req.body.personalReview !== undefined) {
      entry.personalReview = String(req.body.personalReview || '').trim();
    }
    if (req.body.sources !== undefined) {
      entry.sources = normalizeSources(req.body.sources);
    }

    const media = await upsertCanonicalMedia({
      user,
      payload: {
        mediaId: entry.media,
        categories: entry.categories,
        tags: entry.tags,
        personalRating: entry.personalRating,
        personalReview: entry.personalReview,
        sources: entry.sources,
      },
      isPublic,
    });

    const targetListName = isPublic ? 'publicList' : 'privateList';
    if (currentListName !== targetListName) {
      const snapshot = entry.toObject();
      user[currentListName].pull(entryId);
      user[targetListName].unshift(snapshot);
    }

    await user.save({ validateBeforeSave: false });

    const updatedUser = await User.findById(user._id)
      .select('publicList privateList')
      .populate('publicList.media')
      .populate('privateList.media');

    res.status(200).json({
      message: 'Watchlist updated',
      media,
      publicList: updatedUser.publicList,
      privateList: updatedUser.privateList,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/watchlist/:entryId', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { entryId } = req.params;
    const pubEntry = user.publicList.id(entryId);
    const privEntry = user.privateList.id(entryId);
    const target = pubEntry || privEntry;

    if (!target) {
      return res.status(404).json({ message: 'Watchlist entry not found' });
    }

    const mediaId = target.media;
    if (pubEntry) user.publicList.pull(entryId);
    if (privEntry) user.privateList.pull(entryId);

    await user.save({ validateBeforeSave: false });
    await removeUserReviewFromMedia(mediaId, user._id);

    res.status(200).json({ message: 'Removed from watchlist' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// 7. PUBLIC USER SEARCH & PUBLIC TASTE PROFILE
// ==========================================

// Search users by username (replaces huge dropdowns) - GET /api/users/search?q=anand
router.get('/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const filter = q
      ? { username: { $regex: new RegExp(escapeRegex(q), 'i') } }
      : {};

    const users = await User.find(filter)
      .select('username avatar role publicList')
      .limit(10)
      .lean();

    const formatted = users.map((u) => ({
      username: u.username,
      avatarUrl: u.avatar?.url || '',
      role: u.role,
      publicCount: Array.isArray(u.publicList) ? u.publicList.length : 0,
    }));

    // Sort users with most public items first
    formatted.sort((a, b) => b.publicCount - a.publicCount);

    res.status(200).json(formatted);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get any user's public taste preferences & public watchlist - GET /api/users/public/:username
router.get('/public/:username', async (req, res) => {
  try {
    const rawUsername = String(req.params.username || '').trim();
    if (!rawUsername) {
      return res.status(400).json({ message: 'Username is required' });
    }

    const user = await User.findOne({
      username: { $regex: new RegExp(`^${escapeRegex(rawUsername)}$`, 'i') },
    })
      .select('username avatar role preferences publicList createdAt')
      .populate('publicList.media');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Filter out any orphaned entries whose media document was deleted
    const validPublicList = (user.publicList || []).filter((entry) => entry.media);

    res.status(200).json({
      username: user.username,
      avatar: user.avatar,
      role: user.role,
      preferences: user.preferences || {
        languages: ['English'],
        categories: [],
        tags: [],
      },
      publicList: validPublicList,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;