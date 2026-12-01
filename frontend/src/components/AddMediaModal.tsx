'use client';

import { useState, useEffect } from 'react';
import ChipAutocomplete from './ChipAutocomplete';
import {
  CATEGORY_PRESETS,
  COUNTRY_PRESETS,
  LANGUAGE_PRESETS,
  MediaItem,
  MediaType,
  SOURCE_PRESETS,
  SourceLink,
  TAG_PRESETS,
  TYPE_LABELS,
  WatchStatus,
} from '@/data/presets';

const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');

interface AddMediaModalProps {
  isOpen: boolean;
  token: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function extractYouTubeVideoId(url: string): string | null {
  if (!url.trim()) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtube\.com\/watch\?.+&v=)([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const rx of patterns) {
    const m = url.trim().match(rx);
    if (m?.[1]) return m[1];
  }
  return null;
}

export default function AddMediaModal({
  isOpen,
  token,
  onClose,
  onSaved,
}: AddMediaModalProps) {
  const [selectedExisting, setSelectedExisting] = useState<MediaItem | null>(null);
  const [titleMatches, setTitleMatches] = useState<MediaItem[]>([]);
  const [searchingMatches, setSearchingMatches] = useState(false);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<MediaType>('movie');
  const [languages, setLanguages] = useState<string[]>(['English']);
  const [releaseYear, setReleaseYear] = useState<string>('');
  const [country, setCountry] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);

  // Mandatory for brand-new titles; optional when linking an existing catalog entry
  const [youtubeUrl, setYoutubeUrl] = useState('');

  // Legal Streaming Sources (Name only, URL allowed ONLY for YouTube)
  const [sources, setSources] = useState<SourceLink[]>([{ name: '', url: '' }]);

  // Watchlist Details
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [watchStatus, setWatchStatus] = useState<WatchStatus>('completed');
  const [personalRating, setPersonalRating] = useState<number>(8.5);
  const [personalReview, setPersonalReview] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Live duplicate check against existing NextBomma database titles
  useEffect(() => {
    if (!isOpen || selectedExisting) {
      setTitleMatches([]);
      return;
    }

    const q = title.trim();
    if (q.length < 2) {
      setTitleMatches([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearchingMatches(true);
      try {
        const res = await fetch(
          `${API}/api/media/discover?search=${encodeURIComponent(q)}&limit=5&page=1`
        );
        if (res.ok) {
          const data = await res.json();
          setTitleMatches(data.items || []);
        }
      } catch {
        // Ignore silent offline error
      } finally {
        setSearchingMatches(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [title, isOpen, selectedExisting]);

  if (!isOpen) return null;

  const extractedYtId = extractYouTubeVideoId(youtubeUrl);
  const previewThumb = extractedYtId
    ? `https://img.youtube.com/vi/${extractedYtId}/hqdefault.jpg`
    : selectedExisting?.bannerUrl || '';

  const handleSelectExistingMedia = (item: MediaItem) => {
    setSelectedExisting(item);
    setTitle(item.title);
    setType(item.type);
    setLanguages(item.languages?.length ? item.languages : ['English']);
    setReleaseYear(item.releaseYear ? String(item.releaseYear) : '');
    setCountry(item.countryOfOrigin ? [item.countryOfOrigin] : []);
    setCategories(item.categories || []);
    setTags(item.tags || []);
    setSources(
      item.sources?.length
        ? item.sources.map((s) => ({ name: s.name, url: s.url || '' }))
        : [{ name: '', url: '' }]
    );
    const ytSrc = item.sources?.find((s) => extractYouTubeVideoId(s.url || ''));
    setYoutubeUrl(ytSrc?.url || '');
    setTitleMatches([]);
    setError('');
  };

  const clearExistingSelection = () => {
    setSelectedExisting(null);
    setTitle('');
    setReleaseYear('');
    setCountry([]);
    setCategories([]);
    setTags([]);
    setYoutubeUrl('');
    setSources([{ name: '', url: '' }]);
  };

  const updateSource = (idx: number, field: 'name' | 'url', val: string) => {
    setSources((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        if (field === 'name') {
          const isYt = val.trim().toLowerCase() === 'youtube';
          return { name: val, url: isYt ? item.url : '' };
        }
        return { ...item, url: val };
      })
    );
  };

  const hasValidCover = Boolean(extractedYtId || selectedExisting?.bannerUrl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (!hasValidCover) {
      setError(
        'Please select an existing title from suggestions or enter a valid YouTube trailer/movie link.'
      );
      return;
    }

    for (const src of sources) {
      if (src.name.trim().toLowerCase() === 'youtube' && src.url.trim()) {
        if (!extractYouTubeVideoId(src.url)) {
          setError('YouTube source link must be a valid youtube.com or youtu.be URL.');
          return;
        }
      }
    }

    setError('');
    setSubmitting(true);

    try {
      const sanitizedSources = sources
        .filter((s) => s.name.trim())
        .map((s) => ({
          name: s.name.trim(),
          url: s.name.trim().toLowerCase() === 'youtube' ? s.url.trim() : '',
        }));

      const res = await fetch(`${API}/api/users/watchlist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mediaId: selectedExisting?._id || undefined,
          title: title.trim(),
          type,
          languages: languages.length > 0 ? languages : ['English'],
          releaseYear: releaseYear ? Number(releaseYear) : null,
          countryOfOrigin: country[0] || '',
          youtubeUrl: youtubeUrl.trim(),
          bannerUrl: previewThumb,
          categories,
          tags,
          sources: sanitizedSources,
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

      clearExistingSelection();
      setPersonalReview('');
      onSaved(data.message || 'Saved to watchlist!');
      onClose();
    } catch {
      setError('Cannot reach backend server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="nb-modal relative w-full max-w-2xl bg-white border border-gray-200 rounded-2xl shadow-2xl p-6 sm:p-7 space-y-5 my-8 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Add Movie, Anime, or Web Series
            </h2>
            <p className="text-xs text-gray-500">
              Pick an existing title from NextBomma to auto-fill, or add a new one with a YouTube link.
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

        {selectedExisting && (
          <div className="flex items-center justify-between gap-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2.5 text-xs">
            <span className="text-emerald-400 font-semibold">
              ✓ Auto-filled from existing NextBomma catalog ({TYPE_LABELS[selectedExisting.type]})
            </span>
            <button
              type="button"
              onClick={clearExistingSelection}
              className="text-blue-400 hover:underline font-semibold shrink-0"
            >
              Clear &amp; enter new
            </button>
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
                    disabled={Boolean(selectedExisting)}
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
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-gray-600'
                  }`}
                >
                  🔒 Private List
                </button>
              </div>
            </div>
          </div>

          {/* Title (with live DB duplicate matching) + Year + Country */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="relative sm:col-span-6">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-gray-700">Title *</label>
                {searchingMatches && (
                  <span className="text-[10px] text-gray-400">Checking catalog...</span>
                )}
              </div>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => {
                  if (selectedExisting) setSelectedExisting(null);
                  setTitle(e.target.value);
                }}
                placeholder="Type title to search existing or add new..."
                className="w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:border-blue-600"
              />

              {/* Matching Titles Dropdown from NextBomma Database */}
              {!selectedExisting && titleMatches.length > 0 && (
                <div className="absolute z-30 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-gray-50 text-gray-500 border-b border-gray-100">
                    Already on NextBomma — Click to auto-fill
                  </div>
                  <div className="max-h-52 overflow-y-auto divide-y divide-gray-100">
                    {titleMatches.map((match) => (
                      <button
                        key={match._id}
                        type="button"
                        onClick={() => handleSelectExistingMedia(match)}
                        className="w-full flex items-center gap-2.5 p-2 text-left hover:bg-blue-50 transition"
                      >
                        {match.bannerUrl ? (
                          <img
                            src={match.bannerUrl}
                            alt={match.title}
                            className="w-12 h-8 rounded object-cover shrink-0 bg-gray-800"
                          />
                        ) : (
                          <div className="w-12 h-8 rounded bg-gray-700 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-gray-900 truncate">
                            {match.title}
                          </p>
                          <p className="text-[10px] text-gray-500 truncate">
                            {TYPE_LABELS[match.type]}
                            {match.releaseYear ? ` • ${match.releaseYear}` : ''}
                            {match.languages?.length ? ` • ${match.languages.slice(0, 2).join(', ')}` : ''}
                          </p>
                        </div>
                        <span className="text-[11px] font-bold text-amber-500 shrink-0">
                          ★ {match.averageRating > 0 ? match.averageRating.toFixed(1) : 'New'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-700 mb-1">Year</label>
              <input
                type="number"
                min={1888}
                max={2100}
                value={releaseYear}
                onChange={(e) => setReleaseYear(e.target.value)}
                placeholder="2026"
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

          {/* YouTube Trailer / Movie Link (Mandatory only for new titles) */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-3.5 space-y-2.5">
            <label className="block text-xs font-semibold text-gray-800">
              YouTube Trailer / Teaser / Movie Link {selectedExisting ? '(Optional)' : '*'}
              <span className="font-normal text-gray-500 ml-1">
                (Auto-grabs thumbnail in background)
              </span>
            </label>
            <input
              type="url"
              required={!selectedExisting}
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
              className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-blue-600"
            />

            {youtubeUrl.trim() && !extractedYtId && (
              <p className="text-[11px] text-red-500">
                Enter a valid YouTube link (youtube.com/watch?v=..., youtu.be/..., or /shorts/...).
              </p>
            )}

            {previewThumb && (
              <div className="flex items-center gap-3 pt-1">
                <div className="relative h-20 w-36 rounded-lg overflow-hidden border border-gray-200 bg-gray-900 shrink-0">
                  <img
                    src={previewThumb}
                    alt="Cover preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="text-xs text-emerald-500 font-medium">
                  ✓ {selectedExisting ? 'Using existing catalog cover image' : 'Thumbnail grabbed from YouTube'}
                </span>
              </div>
            )}
          </div>

          {/* Available Languages */}
          <ChipAutocomplete
            label="Available Languages"
            placeholder="Type language (Telugu, English, Japanese, Hindi...)"
            options={LANGUAGE_PRESETS}
            selected={languages}
            onChange={setLanguages}
            chipColor="blue"
          />

          {/* Categories & Tags */}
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

          {/* Safe Legal Platforms (Name only; URL allowed ONLY if YouTube) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-gray-700">
                Where to Watch (Platform Name — Link allowed only for official YouTube videos)
              </label>
              <button
                type="button"
                onClick={() => setSources((prev) => [...prev, { name: '', url: '' }])}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                + Add Platform
              </button>
            </div>

            <datalist id="source-platform-presets">
              {SOURCE_PRESETS.map((src) => (
                <option key={src} value={src} />
              ))}
            </datalist>

            {sources.map((src, idx) => {
              const isYouTubeSource = src.name.trim().toLowerCase() === 'youtube';
              return (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    list="source-platform-presets"
                    value={src.name}
                    onChange={(e) => updateSource(idx, 'name', e.target.value)}
                    placeholder="Platform (e.g. Netflix, Prime Video, YouTube)"
                    className={`${
                      isYouTubeSource ? 'col-span-5' : 'col-span-11'
                    } bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:border-blue-600`}
                  />

                  {isYouTubeSource && (
                    <input
                      type="url"
                      value={src.url}
                      onChange={(e) => updateSource(idx, 'url', e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... (optional)"
                      className="col-span-6 bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs sm:text-sm focus:outline-none focus:border-blue-600"
                    />
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setSources((prev) =>
                        prev.length > 1
                          ? prev.filter((_, i) => i !== idx)
                          : [{ name: '', url: '' }]
                      )
                    }
                    className="col-span-1 text-gray-400 hover:text-red-500 text-sm font-bold"
                  >
                    ×
                  </button>
                </div>
              );
            })}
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
                <span className="text-amber-500 font-bold">
                  ★ {personalRating.toFixed(1)} / 10
                </span>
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
              disabled={submitting || !hasValidCover}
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