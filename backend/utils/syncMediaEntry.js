const Media = require('../models/Media');
const { extractYouTubeId, resolveMediaBanner } = require('./youtubeThumbnail');
const { deleteFromCloudinary } = require('../config/cloudinary');

const escapeRegex = (str = '') =>
  String(str).replace(/[.*+?^\${}()|[\]\\]/g, '\\\$&');

const normalizeStringArray = (arr, lowercase = false) => {
  if (!Array.isArray(arr)) return [];
  const cleaned = arr
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .map((item) => (lowercase ? item.toLowerCase() : item));
  return [...new Set(cleaned)];
};

// Only allow clickable URLs if they point to YouTube; all other platforms store name only
const normalizeSources = (sources = []) => {
  if (!Array.isArray(sources)) return [];
  return sources
    .filter((s) => s && String(s.name || '').trim())
    .map((s) => {
      const name = String(s.name).trim();
      const rawUrl = String(s.url || '').trim();
      const ytId = extractYouTubeId(rawUrl);
      return {
        name,
        url: ytId ? rawUrl : '',
      };
    });
};

const updateAverageRating = (media) => {
  if (typeof media.recalculateRating === 'function') {
    media.recalculateRating();
    return;
  }
  const rated = (media.reviews || []).filter(
    (r) => typeof r.rating === 'number' && r.rating > 0
  );
  media.totalRatings = rated.length;
  if (rated.length === 0) {
    media.averageRating = 0;
  } else {
    const sum = rated.reduce((acc, r) => acc + r.rating, 0);
    media.averageRating = Math.round((sum / rated.length) * 10) / 10;
  }
};

const upsertCanonicalMedia = async ({ user, payload, isPublic }) => {
  const title = String(payload.title || '').trim();
  const type = ['movie', 'anime', 'web_series'].includes(payload.type)
    ? payload.type
    : 'movie';

  const languages = normalizeStringArray(payload.languages);
  const categories = normalizeStringArray(payload.categories);
  const tags = normalizeStringArray(payload.tags, true);
  const sources = normalizeSources(payload.sources);

  const youtubeInput = String(payload.youtubeUrl || payload.bannerUrl || '').trim();
  const resolvedBanner = resolveMediaBanner(youtubeInput, sources);

  let media = null;
  if (payload.mediaId) {
    media = await Media.findById(payload.mediaId);
  }
  if (!media && title) {
    media = await Media.findOne({
      title: { $regex: new RegExp(`^${escapeRegex(title)}$`, 'i') },
      type,
    });
  }

  if (!media) {
    if (!resolvedBanner && user.role !== 'admin') {
      throw new Error('A valid YouTube trailer, teaser, or movie link is required.');
    }

    media = new Media({
      title,
      type,
      languages: languages.length > 0 ? languages : ['English'],
      releaseYear: payload.releaseYear ? Number(payload.releaseYear) : null,
      countryOfOrigin: String(payload.countryOfOrigin || '').trim(),
      bannerUrl: resolvedBanner,
      bannerPublicId: '',
      categories,
      tags,
      sources: isPublic
        ? sources.map((s) => ({ ...s, addedBy: user._id }))
        : sources.map((s) => ({ ...s, addedBy: null })),
      isAdminPick: user.role === 'admin',
      createdBy: user._id,
    });
  } else {
    if (languages.length > 0) {
      media.languages = [...new Set([...media.languages, ...languages])];
    }
    if (categories.length > 0) {
      media.categories = [...new Set([...media.categories, ...categories])];
    }
    if (tags.length > 0) {
      media.tags = [...new Set([...media.tags, ...tags])];
    }
    if (payload.releaseYear && !media.releaseYear) {
      media.releaseYear = Number(payload.releaseYear);
    }
    if (payload.countryOfOrigin && !media.countryOfOrigin) {
      media.countryOfOrigin = String(payload.countryOfOrigin).trim();
    }
    if (resolvedBanner && (!media.bannerUrl || user.role === 'admin')) {
      if (
        user.role === 'admin' &&
        media.bannerPublicId &&
        media.bannerPublicId !== payload.bannerPublicId &&
        typeof deleteFromCloudinary === 'function'
      ) {
        await deleteFromCloudinary(media.bannerPublicId);
      }
      media.bannerUrl = resolvedBanner;
    }
    if (user.role === 'admin') {
      media.isAdminPick = true;
    }

    for (const src of sources) {
      const exists = media.sources.some(
        (existing) =>
          existing.name.toLowerCase() === src.name.toLowerCase() &&
          (existing.url || '') === (src.url || '')
      );
      if (!exists) {
        media.sources.push({
          name: src.name,
          url: src.url,
          addedBy: isPublic ? user._id : null,
        });
      }
    }
  }

  media.reviews = media.reviews.filter(
    (r) => String(r.user) !== String(user._id)
  );

  if (isPublic) {
    media.reviews.push({
      user: user._id,
      username: user.username,
      avatarUrl: user.avatar?.url || '',
      rating: Number(payload.personalRating) || 0,
      review: String(payload.personalReview || '').trim(),
      categories,
      tags,
      updatedAt: new Date(),
    });
  }

  updateAverageRating(media);
  await media.save();
  return media;
};

const removeUserReviewFromMedia = async (mediaId, userId) => {
  if (!mediaId) return;
  const media = await Media.findById(mediaId);
  if (!media) return;

  media.reviews = media.reviews.filter(
    (r) => String(r.user) !== String(userId)
  );
  updateAverageRating(media);
  await media.save();
};

module.exports = {
  escapeRegex,
  normalizeStringArray,
  normalizeSources,
  upsertCanonicalMedia,
  removeUserReviewFromMedia,
};