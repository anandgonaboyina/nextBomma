const mongoose = require('mongoose');

const mediaSourceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, trim: true, default: '' },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: true }
);

const mediaReviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    username: { type: String, required: true, trim: true },
    avatarUrl: { type: String, default: '' },
    rating: { type: Number, min: 0, max: 10, default: 0 },
    review: { type: String, trim: true, maxlength: 1000, default: '' },
    categories: [{ type: String, trim: true }],
    tags: [{ type: String, trim: true, lowercase: true }],
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const mediaSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['movie', 'anime', 'web_series'],
      default: 'movie',
      index: true,
    },
    languages: {
      type: [String],
      default: ['English'],
      index: true,
    },
    releaseYear: {
      type: Number,
      min: 1888,
      max: 2100,
      default: null,
      index: true,
    },
    countryOfOrigin: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    bannerUrl: {
      type: String,
      trim: true,
      default: '',
    },
    bannerPublicId: {
      type: String,
      default: '',
    },
    categories: {
      type: [String],
      default: [],
      index: true,
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    sources: [mediaSourceSchema],
    reviews: [mediaReviewSchema],
    averageRating: {
      type: Number,
      default: 0,
      index: true,
    },
    totalRatings: {
      type: Number,
      default: 0,
    },
    isAdminPick: {
      type: Boolean,
      default: false,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

// Helper method to recalculate overall rating from public reviews
mediaSchema.methods.recalculateRating = function () {
  const rated = this.reviews.filter((r) => typeof r.rating === 'number' && r.rating > 0);
  this.totalRatings = rated.length;
  if (rated.length === 0) {
    this.averageRating = 0;
  } else {
    const sum = rated.reduce((acc, r) => acc + r.rating, 0);
    this.averageRating = Math.round((sum / rated.length) * 10) / 10;
  }
};

module.exports = mongoose.models.Media || mongoose.model('Media', mediaSchema);