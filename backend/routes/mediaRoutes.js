const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Media = require('../models/Media');
const User = require('../models/User');
const protect = require('../middleware/authMiddleware');
const {
  upload,
  FOLDERS,
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require('../config/cloudinary');
const { resolveMediaBanner } = require('../utils/youtubeThumbnail');
const {
  escapeRegex,
  normalizeStringArray,
  normalizeSources,
} = require('../utils/syncMediaEntry');

// Admin role guard
const requireAdmin = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('role');
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin privileges required' });
    }
    next();
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// 1. DYNAMIC FILTER METADATA - GET /api/media/filters
// ==========================================
router.get('/filters', async (_req, res) => {
  try {
    const [categories, tags, languages, years, curators] = await Promise.all([
      Media.aggregate([
        { $unwind: '$categories' },
        { $group: { _id: '$categories', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]),
      Media.aggregate([
        { $unwind: '$tags' },
        { $group: { _id: '$tags', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 40 },
      ]),
      Media.aggregate([
        { $unwind: '$languages' },
        { $group: { _id: '$languages', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]),
      Media.aggregate([
        { $match: { releaseYear: { $ne: null } } },
        { $group: { _id: '$releaseYear', count: { $sum: 1 } } },
        { $sort: { _id: -1 } },
      ]),
      Media.aggregate([
        { $unwind: '$reviews' },
        {
          $group: {
            _id: '$reviews.username',
            avatarUrl: { $first: '$reviews.avatarUrl' },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.status(200).json({
      categories: categories.map((c) => ({ name: c._id, count: c.count })),
      tags: tags.map((t) => ({ name: t._id, count: t.count })),
      languages: languages.map((l) => ({ name: l._id, count: l.count })),
      years: years.map((y) => ({ year: y._id, count: y.count })),
      curators: curators.map((u) => ({
        username: u._id,
        avatarUrl: u.avatarUrl,
        count: u.count,
      })),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// 2. PAGINATED, TASTE-BOOSTED DISCOVERY - GET /api/media/discover
// ==========================================
router.get('/discover', protect.optional, async (req, res) => {
  try {
    const {
      type,
      search,
      language,
      category,
      tag,
      year,
      minRating,
      maxRating,
      curator,
      sort = 'taste',
    } = req.query;

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(48, Math.max(1, parseInt(req.query.limit, 10) || 12));
    const skip = (page - 1) * limit;

    // Load user's saved taste preferences (default: ['English'])
    let prefLanguages = ['English'];
    let prefCategories = [];
    let prefTags = [];

    if (req.user?.id) {
      const dbUser = await User.findById(req.user.id).select('preferences');
      if (dbUser?.preferences) {
        if (dbUser.preferences.languages?.length) {
          prefLanguages = dbUser.preferences.languages;
        }
        prefCategories = dbUser.preferences.categories || [];
        prefTags = dbUser.preferences.tags || [];
      }
    }

    const matchStage = {};

    if (type && type !== 'all') {
      matchStage.type = type;
    }

    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      matchStage.$or = [
        { title: rx },
        { categories: rx },
        { tags: rx },
        { languages: rx },
        { countryOfOrigin: rx },
      ];
    }

    if (language && language !== 'all') {
      matchStage.languages = {
        $regex: new RegExp(`^${escapeRegex(language.trim())}$`, 'i'),
      };
    }

    if (category && category !== 'all') {
      matchStage.categories = {
        $regex: new RegExp(`^${escapeRegex(category.trim())}$`, 'i'),
      };
    }

    if (tag && tag !== 'all') {
      matchStage.tags = tag.toLowerCase().trim();
    }

    if (year && year !== 'all') {
      matchStage.releaseYear = Number(year);
    }

    const minR = Number(minRating);
    const maxR = Number(maxRating);
    if ((!Number.isNaN(minR) && minR > 0) || (!Number.isNaN(maxR) && maxR < 10)) {
      matchStage.averageRating = {};
      if (!Number.isNaN(minR) && minR > 0) matchStage.averageRating.$gte = minR;
      if (!Number.isNaN(maxR) && maxR < 10) matchStage.averageRating.$lte = maxR;
    }

    if (curator && curator !== 'all') {
      if (curator === 'admin') {
        matchStage.isAdminPick = true;
      } else {
        matchStage['reviews.username'] = curator.trim();
      }
    }

    // Score each document against user's preferred languages, categories & tags
    const addTasteScoreStage = {
      $addFields: {
        tasteScore: {
          $add: [
            {
              $multiply: [
                { $size: { $setIntersection: ['$languages', prefLanguages] } },
                3,
              ],
            },
            {
              $multiply: [
                { $size: { $setIntersection: ['$categories', prefCategories] } },
                2,
              ],
            },
            {
              $size: { $setIntersection: ['$tags', prefTags] },
            },
          ],
        },
      },
    };

    let sortStage = { tasteScore: -1, averageRating: -1, createdAt: -1 };
    if (sort === 'rating') {
      sortStage = { averageRating: -1, tasteScore: -1, totalRatings: -1 };
    } else if (sort === 'recent') {
      sortStage = { createdAt: -1 };
    } else if (sort === 'year') {
      sortStage = { releaseYear: -1, averageRating: -1 };
    }

    const [result] = await Media.aggregate([
      { $match: matchStage },
      addTasteScoreStage,
      {
        $facet: {
          items: [{ $sort: sortStage }, { $skip: skip }, { $limit: limit }],
          totalCount: [{ $count: 'count' }],
        },
      },
    ]);

    const items = result?.items || [];
    const totalItems = result?.totalCount?.[0]?.count || 0;
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));

    res.status(200).json({
      items,
      page,
      totalPages,
      totalItems,
      appliedPreferences: {
        languages: prefLanguages,
        categories: prefCategories,
        tags: prefTags,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// 3. SINGLE MEDIA DETAIL CARD - GET /api/media/:id
// ==========================================
router.get('/:id', async (req, res) => {
  try {
    const media = await Media.findById(req.params.id)
      .populate('reviews.user', 'username avatar')
      .lean();

    if (!media) {
      return res.status(404).json({ message: 'Title not found' });
    }

    media.reviews = (media.reviews || []).map((rev) => {
      const populatedUser =
        rev.user && typeof rev.user === 'object' ? rev.user : null;

      return {
        ...rev,
        user: populatedUser ? populatedUser._id : rev.user,
        username: populatedUser?.username || rev.username,
        avatarUrl: populatedUser?.avatar?.url || rev.avatarUrl || '',
      };
    });

    res.status(200).json(media);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// 4. UPLOAD MEDIA BANNER TO CLOUDINARY - POST /api/media/upload-banner
// ==========================================
router.post(
  '/upload-banner',
  protect,
  upload.single('banner'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'No banner image provided' });
      }

      const uploaded = await uploadBufferToCloudinary(
        req.file.buffer,
        FOLDERS.MEDIA_BANNERS
      );

      res.status(200).json({
        url: uploaded.url,
        publicId: uploaded.publicId,
      });
    } catch (err) {
      res.status(400).json({ message: err.message || 'Banner upload failed' });
    }
  }
);

// ==========================================
// 5. ADMIN FULL EDIT & DELETE - PUT & DELETE /api/media/:id/admin
// ==========================================
router.put('/:id/admin', protect, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid media ID' });
    }

    const media = await Media.findById(req.params.id);
    if (!media) return res.status(404).json({ message: 'Media not found' });

    if (req.body.title) media.title = String(req.body.title).trim();
    if (['movie', 'anime', 'web_series'].includes(req.body.type)) {
      media.type = req.body.type;
    }
    if (req.body.languages !== undefined) {
      const langs = normalizeStringArray(req.body.languages);
      if (langs.length > 0) media.languages = langs;
    }
    if (req.body.releaseYear !== undefined) {
      media.releaseYear = req.body.releaseYear ? Number(req.body.releaseYear) : null;
    }
    if (req.body.countryOfOrigin !== undefined) {
      media.countryOfOrigin = String(req.body.countryOfOrigin).trim();
    }
    if (req.body.categories !== undefined) {
      media.categories = normalizeStringArray(req.body.categories);
    }
    if (req.body.tags !== undefined) {
      media.tags = normalizeStringArray(req.body.tags, true);
    }
    if (req.body.sources !== undefined) {
      media.sources = normalizeSources(req.body.sources).map((s) => ({
        ...s,
        addedBy: req.user.id,
      }));
    }
    if (req.body.isAdminPick !== undefined) {
      media.isAdminPick = Boolean(req.body.isAdminPick);
    }

    // Handle banner replacement (Cloudinary upload or direct/YouTube URL)
    if (req.body.bannerUrl !== undefined) {
      const newBannerUrl = resolveMediaBanner(req.body.bannerUrl, media.sources);
      const newPublicId = String(req.body.bannerPublicId || '').trim();

      if (media.bannerPublicId && media.bannerPublicId !== newPublicId) {
        await deleteFromCloudinary(media.bannerPublicId);
      }

      media.bannerUrl = newBannerUrl;
      media.bannerPublicId = newPublicId;
    }

    await media.save();
    res.status(200).json(media);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id/admin', protect, requireAdmin, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid media ID' });
    }

    const media = await Media.findById(req.params.id);
    if (!media) return res.status(404).json({ message: 'Media not found' });

    if (media.bannerPublicId) {
      await deleteFromCloudinary(media.bannerPublicId);
    }

    // Clean up watchlist pointers across users
    await User.updateMany(
      {},
      {
        $pull: {
          publicList: { media: media._id },
          privateList: { media: media._id },
        },
      }
    );

    await media.deleteOne();
    res.status(200).json({ message: 'Media deleted permanently' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;