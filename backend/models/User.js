const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const sourceLinkSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const userWatchlistEntrySchema = new mongoose.Schema(
  {
    media: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Media',
      required: true,
    },
    watchStatus: {
      type: String,
      enum: ['plan_to_watch', 'watching', 'completed', 'dropped'],
      default: 'completed',
    },
    categories: [{ type: String, trim: true }],
    tags: [{ type: String, trim: true, lowercase: true }],
    personalRating: {
      type: Number,
      min: 0,
      max: 10,
      default: 0,
    },
    personalReview: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    sources: [sourceLinkSchema],
  },
  { timestamps: true }
);

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
    },
    email: {
      type: String,
      unique: true,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters long'],
      maxlength: [128, 'Password cannot exceed 128 characters'],
      validate: {
        validator: function (value) {
          const hasNumber = /\d/.test(value);
          const hasLowercase = /[a-z]/.test(value);
          const hasUppercase = /[A-Z]/.test(value);
          const hasAllowedSpecial = /[#@*$]/.test(value);
          const onlyAllowedChars = /^[A-Za-z0-9#$*@]+$/.test(value);
          return (
            hasNumber &&
            hasLowercase &&
            hasUppercase &&
            hasAllowedSpecial &&
            onlyAllowedChars
          );
        },
        message:
          'Password must contain at least one uppercase letter, one lowercase letter, one number, and at least one of: # * $ @ (no other symbols allowed)',
      },
    },
    googleId: {
      type: String,
      default: null,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    avatar: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
    },
    preferences: {
      languages: {
        type: [String],
        default: ['English'],
      },
      categories: {
        type: [String],
        default: [],
      },
      tags: {
        type: [String],
        default: [],
      },
    },
    publicList: [userWatchlistEntrySchema],
    privateList: [userWatchlistEntrySchema],
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
