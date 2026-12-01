'use client';

import { useState } from 'react';
import ChipAutocomplete from './ChipAutocomplete';
import {
  CATEGORY_PRESETS,
  COUNTRY_PRESETS,
  LANGUAGE_PRESETS,
  MediaType,
  SOURCE_PRESETS,
  SourceLink,
  TAG_PRESETS,
  WatchStatus,
} from '@/data/presets';

const API = process.env.NEXT_PUBLIC_API_URL;

interface AddMediaModalProps {
  isOpen: boolean;
  token: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

function getPreviewThumbnail(url: string): string {
  if (!url.trim()) return '';
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtube\.com\/watch\?.+&v=)([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const rx of patterns) {
    const m = url.match(rx);
    if (m?.[1]) return `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg`;
  }
  return url.trim();
}

export default function AddMediaModal({
  isOpen,
  token,
  onClose,
  onSaved,
}: AddMediaModalProps) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<MediaType>('movie');
  const [languages, setLanguages] = useState<string[]>(['English']);
  const [releaseYear, setReleaseYear] = useState<string>("");
  const [country, setCountry] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);

  // Banner upload mode: 'link' (URL or YouTube) | 'upload' (Cloudinary)
  const [bannerMode, setBannerMode] = useState<'link' | 'upload'>('link');
  const [bannerUrl, setBannerUrl] = useState('');
  const [bannerPublicId, setBannerPublicId] = useState('');
  const [uploadingBanner, setUploadingBanner] = useState(false);

  // Source links / platforms array
  const [sources, setSources] = useState<SourceLink[]>([{ name: '', url: '' }]);

  // User watchlist specifics (Public by default)
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [watchStatus, setWatchStatus] = useState<WatchStatus>('completed');
  const [personalRating, setPersonalRating] = useState<number>(8.5);
  const [personalReview, setPersonalReview] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleBannerFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingBanner(true);

    try {
      const formData = new FormData();
      formData.append('banner', file);

      const res = await fetch(`${API}/api/media/upload-banner`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Banner upload failed');
        return;
      }
      setBannerUrl(data.url);
      setBannerPublicId(data.publicId);
    } catch {
      setError('Failed to upload image to Cloudinary.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const updateSource = (idx: number, field: 'name' | 'url', val: string) => {
    setSources((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setError('');
    setSubmitting(true);

    try {
      const validSources = sources.filter((s) => s.name.trim());
      const res = await fetch(`${API}/api/users/watchlist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          type,
          languages: languages.length > 0 ? languages : ['English'],
          releaseYear: releaseYear ? Number(releaseYear) : null,
          countryOfOrigin: country[0] || '',
          bannerUrl,
          bannerPublicId,
          categories,
          tags,
          sources: validSources,
          visibility,
          watchStatus,
          personalRating,
          personalReview,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Failed to save entry');
        return;
      }

      // Reset form
      setTitle('');
      setCategories([]);
      setTags([]);
      setBannerUrl('');
      setBannerPublicId('');
      setSources([{ name: '', url: '' }]);
      setPersonalReview('');
      onSaved(data.message || 'Saved to watchlist!');
      onClose();
    } catch {
      setError('Cannot reach backend server.');
    } finally {
      setSubmitting(false);
    }
  };

  const previewImg = getPreviewThumbnail(bannerUrl);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl bg-white border border-gray-200 rounded-2xl shadow-2xl p-6 sm:p-7 space-y-5 my-8 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Add Movie, Anime, or Web Series</h2>
            <p className="text-xs text-gray-500">
              Links to existing catalog if already present, or creates a new shared card.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-xs p-3 rounded-lg">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Section Type + Visibility */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Section *</label>
              <div className="grid grid-cols-3 bg-gray-100 p-1 rounded-xl text-xs font-medium">
                {(
                  [
                    { id: 'movie', label: 'Movie' },
                    { id: 'anime', label: 'Anime' },
                    { id: 'web_series', label: 'Web Series' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setType(tab.id)}
                    className={`py-1.5 rounded-lg transition ${
                      type === tab.id ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                List Visibility (Public by default)
              </label>
              <div className="grid grid-cols-2 bg-gray-100 p-1 rounded-xl text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`py-1.5 rounded-lg transition ${
                    visibility === 'public'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-gray-600'
                  }`}
                >
                  🌐 Public List
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  className={`py-1.5 rounded-lg transition ${
                    visibility === 'private'
                      ? 'bg-gray-900 text-white shadow-xs'
                      : 'text-gray-600'
                  }`}
                >
                  🔒 Private List
                </button>
              </div>
            </div>
          </div>

          {/* Title, Year & Country */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-gray-700 mb-1">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Interstellar, Attack on Titan, Dark"
                className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-700 mb-1">Year</label>
              <input
                type="number"
                min={1888}
                max={2100}
                value={releaseYear}
                onChange={(e) => setReleaseYear(e.target.value)}
                placeholder="2024"
                className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="sm:col-span-4">
              <ChipAutocomplete
                label="Country of Origin"
                placeholder="Search country..."
                options={COUNTRY_PRESETS}
                selected={country}
                onChange={setCountry}
                singleSelect
                chipColor="emerald"
              />
            </div>
          </div>

          {/* Available Languages (Multiple) */}
          <ChipAutocomplete
            label="Available Languages (Select one or more)"
            placeholder="Type language (English, Telugu, Japanese...)"
            options={LANGUAGE_PRESETS}
            selected={languages}
            onChange={setLanguages}
            chipColor="blue"
          />

          {/* Categories & Tags Autocomplete Chips */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ChipAutocomplete
              label="Categories / Genres"
              placeholder="Search comedy, thriller, rom-com..."
              options={CATEGORY_PRESETS}
              selected={categories}
              onChange={setCategories}
              chipColor="amber"
            />
            <ChipAutocomplete
              label="Personal Tags"
              placeholder="Search rewatch, mind-bending..."
              options={TAG_PRESETS}
              selected={tags}
              onChange={setTags}
              lowercase
              chipColor="indigo"
            />
          </div>

          {/* Banner Photo: URL / YouTube Link OR Cloudinary Upload */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-gray-700">
                Banner Image (Link / YouTube Thumbnail or Cloudinary Upload)
              </label>
              <div className="flex gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setBannerMode('link')}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    bannerMode === 'link'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-gray-600 border border-gray-200'
                  }`}
                >
                  Paste Link / YT
                </button>
                <button
                  type="button"
                  onClick={() => setBannerMode('upload')}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    bannerMode === 'upload'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-gray-600 border border-gray-200'
                  }`}
                >
                  Upload Image
                </button>
              </div>
            </div>

            {bannerMode === 'link' ? (
              <input
                type="url"
                value={bannerUrl}
                onChange={(e) => {
                  setBannerUrl(e.target.value);
                  setBannerPublicId('');
                }}
                placeholder="Paste image URL or YouTube trailer/movie URL (auto-grabs thumbnail)"
                className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-blue-600"
              />
            ) : (
              <div className="flex items-center gap-3">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleBannerFileUpload}
                  disabled={uploadingBanner}
                  className="text-xs text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {uploadingBanner && (
                  <span className="text-xs text-blue-600 font-medium">Uploading...</span>
                )}
              </div>
            )}

            {previewImg && (
              <div className="relative h-28 w-48 rounded-lg overflow-hidden border border-gray-200 bg-gray-100">
                <img
                  src={previewImg}
                  alt="Banner preview"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          {/* Where to Watch / Source Links Array */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-gray-700">
                Where to Watch (Platform Name &amp; Optional Link — YouTube links auto-grab thumbnail)
              </label>
              <button
                type="button"
                onClick={() => setSources((prev) => [...prev, { name: '', url: '' }])}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                + Add Source
              </button>
            </div>

            <datalist id="source-platform-presets">
              {SOURCE_PRESETS.map((src) => (
                <option key={src} value={src} />
              ))}
            </datalist>

            {sources.map((src, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  list="source-platform-presets"
                  value={src.name}
                  onChange={(e) => updateSource(idx, 'name', e.target.value)}
                  placeholder="Platform (e.g. Netflix, YouTube)"
                  className="col-span-5 bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:border-blue-600"
                />
                <input
                  type="url"
                  value={src.url}
                  onChange={(e) => updateSource(idx, 'url', e.target.value)}
                  placeholder="https://... (optional)"
                  className="col-span-6 bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSources((prev) =>
                      prev.length > 1 ? prev.filter((_, i) => i !== idx) : [{ name: '', url: '' }]
                    )
                  }
                  className="col-span-1 text-gray-400 hover:text-red-500 text-sm font-bold"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          {/* Personal Rating, Status & Review */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Watch Status
              </label>
              <select
                value={watchStatus}
                onChange={(e) => setWatchStatus(e.target.value as WatchStatus)}
                className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
              >
                <option value="completed">Completed</option>
                <option value="watching">Watching</option>
                <option value="plan_to_watch">Plan to Watch</option>
                <option value="dropped">Dropped</option>
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                <span>Your Personal Rating</span>
                <span className="text-amber-600 font-bold">★ {personalRating.toFixed(1)} / 10</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={personalRating}
                onChange={(e) => setPersonalRating(Number(e.target.value))}
                className="w-full accent-blue-600 mt-2"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">
              Personal Review / Notes
            </label>
            <textarea
              rows={2}
              value={personalReview}
              onChange={(e) => setPersonalReview(e.target.value)}
              placeholder={
                visibility === 'public'
                  ? 'Share your review (visible publicly with your @username)...'
                  : 'Private note (only visible to you)...'
              }
              className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingBanner}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2 rounded-xl text-sm disabled:opacity-50 transition"
            >
              {submitting ? 'Saving...' : 'Save to Watchlist'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}