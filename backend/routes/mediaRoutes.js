const express = require('express');
const router = express.Router();
const Media = require('../models/Media');
const User = require('../models/User');
const protect = require('../middleware/authMiddleware');

// ==========================================
// PUBLIC DISCOVERY ROUTES (No Login Needed)
// ==========================================

// 1. GET DYNAMIC CATEGORIES, TAGS & CURATORS - GET /api/media/filters
router.get('/filters', async (_req, res) => {
  try {
    const [categories, tags, curators] = await Promise.all([
      Media.aggregate([
        { $match: { isPublic: true } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
      ]),
      Media.aggregate([
        { $match: { isPublic: true } },
        { $unwind: '$tags' },
        { $group: { _id: '$tags', count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 25 },
      ]),
      Media.aggregate([
        { $match: { isPublic: true } },
        { $group: { _id: '$user', count: { $sum: 1 } } },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'userInfo',
          },
        },
        { $unwind: '$userInfo' },
        {
          $project: {
            _id: 0,
            username: '$userInfo.username',
            role: '$userInfo.role',
            count: 1,
          },
        },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.status(200).json({
      categories: categories.map((c) => ({ name: c._id, count: c.count })),
      tags: tags.map((t) => ({ name: t._id, count: t.count })),
      curators,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. SEARCH & FILTER PUBLIC WATCHLISTS - GET /api/media/discover
router.get('/discover', async (req, res) => {
  try {
    const { search, category, tag, curator, minRating, sort } = req.query;
    const filter = { isPublic: true };

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { title: { $regex: escaped, $options: 'i' } },
        { category: { $regex: escaped, $options: 'i' } },
        { tags: { $regex: escaped, $options: 'i' } },
      ];
    }

    if (category && category !== 'all') {
      const escapedCat = category.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.category = { $regex: new RegExp(`^${escapedCat}$`, 'i') };
    }

    if (tag && tag !== 'all') {
      filter.tags = tag.toLowerCase().trim();
    }

    if (curator && curator !== 'all') {
      if (curator === 'admin') {
        filter.isAdminPick = true;
      } else {
        const targetUser = await User.findOne({ username: curator.trim() }).select('_id');
        if (!targetUser) return res.status(200).json([]);
        filter.user = targetUser._id;
      }
    }

    if (minRating && Number(minRating) > 0) {
      filter.rating = { $gte: Number(minRating) };
    }

    const sortQuery =
      sort === 'rating' ? { rating: -1, updatedAt: -1 } : { updatedAt: -1 };

    const items = await Media.find(filter)
      .populate('user', 'username role')
      .sort(sortQuery)
      .limit(100);

    res.status(200).json(items);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// PROTECTED PERSONAL WATCHLIST ROUTES
// ==========================================
router.use(protect);

// 3. GET LOGGED-IN USER'S OWN WATCHLIST (Public + Private) - GET /api/media/mine
router.get('/mine', async (req, res) => {
  try {
    const { status, category, search } = req.query;
    const filter = { user: req.user.id };

    if (status && status !== 'all') filter.status = status;
    if (category && category !== 'all') filter.category = category;
    if (search && search.trim()) {
      filter.title = { $regex: search.trim(), $options: 'i' };
    }

    const items = await Media.find(filter).sort({ updatedAt: -1 });
    res.status(200).json(items);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. ADD NEW WATCHLIST ENTRY - POST /api/media
router.post('/', async (req, res) => {
  try {
    const dbUser = await User.findById(req.user.id).select('role');
    if (!dbUser) return res.status(404).json({ message: 'User not found' });

    // Normalize tags from comma-separated string or array
    let normalizedTags = [];
    if (Array.isArray(req.body.tags)) {
      normalizedTags = req.body.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
    } else if (typeof req.body.tags === 'string') {
      normalizedTags = req.body.tags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
    }

    const entry = await Media.create({
      title: req.body.title,
      type: req.body.type || 'movie',
      category: req.body.category,
      tags: [...new Set(normalizedTags)],
      status: req.body.status || 'completed',
      rating: req.body.rating ?? 0,
      isPublic: req.body.isPublic !== undefined ? Boolean(req.body.isPublic) : true,
      notes: req.body.notes || '',
      user: req.user.id,
      isAdminPick: dbUser.role === 'admin',
    });

    res.status(201).json(entry);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 5. UPDATE ENTRY (status, rating, visibility, category, tags) - PUT /api/media/:id
router.put('/:id', async (req, res) => {
  try {
    delete req.body.user;
    delete req.body.isAdminPick;

    if (typeof req.body.tags === 'string') {
      req.body.tags = [
        ...new Set(
          req.body.tags
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter(Boolean)
        ),
      ];
    }

    const updated = await Media.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      req.body,
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ message: 'Entry not found' });
    }
    res.status(200).json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 6. DELETE ENTRY - DELETE /api/media/:id
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Media.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Entry not found' });
    }
    res.status(200).json({ message: 'Entry deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;