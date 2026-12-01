'use client';

import { useState, useEffect } from 'react';
import ChipAutocomplete from './ChipAutocomplete';
import { extractYouTubeVideoId } from './AddMediaModal';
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
  UserProfile,
  WatchlistEntry,
  WatchStatus,
} from '@/data/presets';

const API = process.env.NEXT_PUBLIC_API_URL;

interface MediaDetailModalProps {
  mediaId: string | null;
  token: string;
  currentUser: UserProfile | null;
  myEntry?: WatchlistEntry | null;
  myVisibility?: 'public' | 'private';
  onClose: () => void;
  onRequireAuth: (msg: string) => void;
  onUpdated: (msg?: string) => void;
  onSelectUser?: (username: string) => void;
}

export default function MediaDetailModal({
  mediaId,
  token,
  currentUser,
  myEntry,
  myVisibility = 'public',
  onClose,
  onRequireAuth,
  onUpdated,
  onSelectUser,
}: MediaDetailModalProps) {
  const [media, setMedia] = useState<MediaItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Personal Watchlist / Review Editor state
  const [watchStatus, setWatchStatus] = useState<WatchStatus>('completed');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [personalRating, setPersonalRating] = useState<number>(8);
  const [personalReview, setPersonalReview] = useState('');
  const [userCategories, setUserCategories] = useState<string[]>([]);
  const [userTags, setUserTags] = useState<string[]>([]);
  const [userSources, setUserSources] = useState<SourceLink[]>([]);

  // Admin Full Edit Mode state
  const [adminMode, setAdminMode] = useState(false);
  const [adminTitle, setAdminTitle] = useState('');
  const [adminType, setAdminType] = useState<MediaType>('movie');
  const [adminYear, setAdminYear] = useState('');
  const [adminCountry, setAdminCountry] = useState<string[]>([]);
  const [adminLanguages, setAdminLanguages] = useState<string[]>([]);
  const [adminCategories, setAdminCategories] = useState<string[]>([]);
  const [adminTags, setAdminTags] = useState<string[]>([]);
  const [adminBannerUrl, setAdminBannerUrl] = useState('');
  const [adminBannerPublicId, setAdminBannerPublicId] = useState('');
  const [adminSources, setAdminSources] = useState<SourceLink[]>([]);
  const [adminPick, setAdminPick] = useState(false);
  const [uploadingAdminBanner, setUploadingAdminBanner] = useState(false);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});
  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    if (!mediaId) return;
    setLoading(true);
    setAdminMode(false);
    setMsg('');
    setErr('');

    fetch(`${API}/api/media/${mediaId}`)
      .then((res) => res.json())
      .then((data: MediaItem) => {
        setMedia(data);
        setAdminTitle(data.title || '');
        setAdminType(data.type || 'movie');
        setAdminYear(data.releaseYear ? String(data.releaseYear) : '');
        setAdminCountry(data.countryOfOrigin ? [data.countryOfOrigin] : []);
        setAdminLanguages(data.languages || ['English']);
        setAdminCategories(data.categories || []);
        setAdminTags(data.tags || []);
        setAdminBannerUrl(data.bannerUrl || '');
        setAdminBannerPublicId(data.bannerPublicId || '');
        setAdminSources(data.sources?.length ? data.sources : [{ name: '', url: '' }]);
        setAdminPick(Boolean(data.isAdminPick));
      })
      .catch(() => setErr('Failed to load title details'))
      .finally(() => setLoading(false));
  }, [mediaId]);

  useEffect(() => {
    if (myEntry) {
      setWatchStatus(myEntry.watchStatus || 'completed');
      setVisibility(myVisibility);
      setPersonalRating(myEntry.personalRating ?? 8);
      setPersonalReview(myEntry.personalReview || '');
      setUserCategories(myEntry.categories || []);
      setUserTags(myEntry.tags || []);
      setUserSources(myEntry.sources?.length ? myEntry.sources : []);
    } else if (media) {
      setWatchStatus('plan_to_watch');
      setVisibility('public');
      setPersonalRating(8);
      setPersonalReview('');
      setUserCategories(media.categories?.slice(0, 3) || []);
      setUserTags(media.tags?.slice(0, 3) || []);
      setUserSources([]);
    }
  }, [myEntry, myVisibility, media]);

  if (!mediaId) return null;

  const refreshDetail = async () => {
    const res = await fetch(`${API}/api/media/${mediaId}`);
    if (res.ok) setMedia(await res.json());
  };

  const handleSaveMyEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth('Sign in or register to rate, review, and save this title to your list.');
      return;
    }
    if (!media) return;

    setSaving(true);
    setErr('');
    setMsg('');

    try {
      const sanitizedSources = userSources
        .filter((s) => s.name.trim())
        .map((s) => ({
          name: s.name.trim(),
          url:
            s.name.trim().toLowerCase() === 'youtube' && extractYouTubeVideoId(s.url)
              ? s.url.trim()
              : '',
        }));

      const url = myEntry
        ? `${API}/api/users/watchlist/${myEntry._id}`
        : `${API}/api/users/watchlist`;
      const method = myEntry ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mediaId: media._id,
          title: media.title,
          type: media.type,
          watchStatus,
          visibility,
          personalRating,
          personalReview,
          categories: userCategories,
          tags: userTags,
          sources: sanitizedSources,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.message || 'Failed to save');
        return;
      }

      setMsg(data.message || 'Saved!');
      await refreshDetail();
      onUpdated(data.message);
    } catch {
      setErr('Server connection error.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdminBannerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAdminBanner(true);
    try {
      const formData = new FormData();
      formData.append('banner', file);
      const res = await fetch(`${API}/api/media/upload-banner`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setAdminBannerUrl(data.url);
        setAdminBannerPublicId(data.publicId);
      } else {
        setErr(data.message || 'Upload failed');
      }
    } finally {
      setUploadingAdminBanner(false);
    }
  };

  const handleAdminSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!media) return;
    setSaving(true);
    setErr('');
    try {
      const sanitizedAdminSources = adminSources
        .filter((s) => s.name.trim())
        .map((s) => ({
          name: s.name.trim(),
          url:
            s.name.trim().toLowerCase() === 'youtube' && extractYouTubeVideoId(s.url)
              ? s.url.trim()
              : '',
        }));

      const res = await fetch(`${API}/api/media/${media._id}/admin`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: adminTitle,
          type: adminType,
          releaseYear: adminYear ? Number(adminYear) : null,
          countryOfOrigin: adminCountry[0] || '',
          languages: adminLanguages,
          categories: adminCategories,
          tags: adminTags,
          bannerUrl: adminBannerUrl,
          bannerPublicId: adminBannerPublicId,
          sources: sanitizedAdminSources,
          isAdminPick: adminPick,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.message || 'Admin update failed');
        return;
      }
      setMedia(data);
      setAdminMode(false);
      setMsg('Admin changes published!');
      onUpdated('Media details updated by Admin');
    } catch {
      setErr('Failed to save admin changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdminDelete = async () => {
    if (!media || !confirm(`Permanently delete "${media.title}" from the entire catalog?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`${API}/api/media/${media._id}/admin`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        onUpdated(`Deleted "${media.title}"`);
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col"
      >
        {/* Top Close & Admin Toggle */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
          {isAdmin && media && (
            <button
              type="button"
              onClick={() => setAdminMode((prev) => !prev)}
              className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow"
            >
              {adminMode ? 'Exit Admin Edit' : '✎ Admin Edit'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="bg-white/90 hover:bg-white text-gray-800 w-8 h-8 rounded-full shadow flex items-center justify-center font-bold"
          >
            ✕
          </button>
        </div>

        {loading || !media ? (
          <div className="p-16 text-center text-sm text-gray-500">Loading details...</div>
        ) : (
          <div className="overflow-y-auto">
            {/* Banner Header */}
            <div className="relative h-52 sm:h-64 w-full bg-gradient-to-r from-slate-800 to-blue-900">
              {media.bannerUrl && (
                <img
                  src={media.bannerUrl}
                  alt={media.title}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="absolute bottom-4 left-6 right-6 text-white space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] uppercase tracking-wider font-bold px-2.5 py-0.5 rounded bg-blue-600">
                    {TYPE_LABELS[media.type]}
                  </span>
                  {media.releaseYear && (
                    <span className="text-xs bg-white/20 px-2 py-0.5 rounded">
                      {media.releaseYear}
                    </span>
                  )}
                  {media.countryOfOrigin && (
                    <span className="text-xs bg-white/20 px-2 py-0.5 rounded">
                      {media.countryOfOrigin}
                    </span>
                  )}
                  {media.isAdminPick && (
                    <span className="text-xs font-semibold bg-purple-600 px-2.5 py-0.5 rounded-full">
                      ★ Admin Pick
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-end justify-between gap-2">
                  <h2 className="text-2xl sm:text-3xl font-extrabold">{media.title}</h2>
                  <div className="bg-black/60 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-white/15 text-right">
                    <span className="text-amber-400 font-extrabold text-lg">
                      ★ {media.averageRating > 0 ? media.averageRating.toFixed(1) : 'N/A'}
                    </span>
                    <span className="text-xs text-gray-300 ml-1">
                      ({media.totalRatings} {media.totalRatings === 1 ? 'rating' : 'ratings'})
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {msg && (
                <div className="bg-green-50 border border-green-200 text-green-700 text-xs p-3 rounded-lg">
                  {msg}
                </div>
              )}
              {err && (
                <div className="bg-red-50 border border-red-200 text-red-600 text-xs p-3 rounded-lg">
                  {err}
                </div>
              )}

              {/* ADMIN FULL EDIT FORM */}
              {adminMode && isAdmin ? (
                <form
                  onSubmit={handleAdminSave}
                  className="bg-purple-50/70 border border-purple-200 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-purple-900">
                      Admin Master Catalog Editor
                    </h3>
                    <label className="flex items-center gap-2 text-xs font-semibold text-purple-900">
                      <input
                        type="checkbox"
                        checked={adminPick}
                        onChange={(e) => setAdminPick(e.target.checked)}
                      />
                      Feature as Admin Pick
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-6">
                      <label className="block text-xs font-medium text-gray-700 mb-1">Title</label>
                      <input
                        type="text"
                        required
                        value={adminTitle}
                        onChange={(e) => setAdminTitle(e.target.value)}
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-medium text-gray-700 mb-1">Section</label>
                      <select
                        value={adminType}
                        onChange={(e) => setAdminType(e.target.value as MediaType)}
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      >
                        <option value="movie">Movie</option>
                        <option value="anime">Anime</option>
                        <option value="web_series">Web Series</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-medium text-gray-700 mb-1">Year</label>
                      <input
                        type="number"
                        value={adminYear}
                        onChange={(e) => setAdminYear(e.target.value)}
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ChipAutocomplete
                      label="Available Languages"
                      placeholder="Add languages..."
                      options={LANGUAGE_PRESETS}
                      selected={adminLanguages}
                      onChange={setAdminLanguages}
                    />
                    <ChipAutocomplete
                      label="Country of Origin"
                      placeholder="Select country..."
                      options={COUNTRY_PRESETS}
                      selected={adminCountry}
                      onChange={setAdminCountry}
                      singleSelect
                      chipColor="emerald"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ChipAutocomplete
                      label="Master Categories"
                      placeholder="Add categories..."
                      options={CATEGORY_PRESETS}
                      selected={adminCategories}
                      onChange={setAdminCategories}
                      chipColor="amber"
                    />
                    <ChipAutocomplete
                      label="Master Tags"
                      placeholder="Add tags..."
                      options={TAG_PRESETS}
                      selected={adminTags}
                      onChange={setAdminTags}
                      lowercase
                      chipColor="indigo"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-gray-700">
                      YouTube Link or Cloudinary Banner Upload
                    </label>
                    <input
                      type="url"
                      value={adminBannerUrl}
                      onChange={(e) => {
                        setAdminBannerUrl(e.target.value);
                        setAdminBannerPublicId('');
                      }}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAdminBannerFile}
                      disabled={uploadingAdminBanner}
                      className="text-xs text-gray-600"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <label className="text-xs font-medium text-gray-700">
                        Available Watch Platforms (Links allowed only for YouTube)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setAdminSources((prev) => [...prev, { name: '', url: '' }])
                        }
                        className="text-xs font-semibold text-purple-700"
                      >
                        + Add Platform
                      </button>
                    </div>
                    {adminSources.map((src, i) => {
                      const isYt = src.name.trim().toLowerCase() === 'youtube';
                      return (
                        <div key={i} className="grid grid-cols-12 gap-2">
                          <input
                            type="text"
                            list="detail-source-presets"
                            value={src.name}
                            onChange={(e) =>
                              setAdminSources((prev) =>
                                prev.map((item, idx) =>
                                  idx === i
                                    ? {
                                        name: e.target.value,
                                        url:
                                          e.target.value.trim().toLowerCase() === 'youtube'
                                            ? item.url
                                            : '',
                                      }
                                    : item
                                )
                              )
                            }
                            placeholder="Platform"
                            className={`${
                              isYt ? 'col-span-5' : 'col-span-11'
                            } bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs`}
                          />
                          {isYt && (
                            <input
                              type="url"
                              value={src.url}
                              onChange={(e) =>
                                setAdminSources((prev) =>
                                  prev.map((item, idx) =>
                                    idx === i ? { ...item, url: e.target.value } : item
                                  )
                                )
                              }
                              placeholder="YouTube URL"
                              className="col-span-6 bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setAdminSources((prev) => prev.filter((_, idx) => idx !== i))
                            }
                            className="col-span-1 text-red-500 font-bold"
                          >
                            ×
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={handleAdminDelete}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Delete Title Permanently
                    </button>
                    <button
                      type="submit"
                      disabled={saving || uploadingAdminBanner}
                      className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-4 py-2 rounded-lg"
                    >
                      {saving ? 'Saving...' : 'Save Admin Changes'}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {/* Languages, Categories & Tags */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-gray-500 mr-1">Languages:</span>
                      {media.languages?.map((lang) => (
                        <span
                          key={lang}
                          className="text-xs font-medium bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full"
                        >
                          {lang}
                        </span>
                      ))}
                    </div>

                    {media.categories?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-gray-500 mr-1">
                          Categories:
                        </span>
                        {media.categories.map((cat) => (
                          <span
                            key={cat}
                            className="text-xs font-medium bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-full"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    )}

                    {media.tags?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-gray-500 mr-1">Tags:</span>
                        {media.tags.map((t) => (
                          <span
                            key={t}
                            className="text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Legal Available Platforms & YouTube Watch Links */}
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                      Available On
                    </h3>
                    {media.sources?.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {media.sources.map((src, i) => {
                          const isSafeYouTube =
                            src.url && Boolean(extractYouTubeVideoId(src.url));
                          return isSafeYouTube ? (
                            <a
                              key={i}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 px-3 py-1.5 rounded-lg transition"
                            >
                              <span>▶ Watch on {src.name}</span>
                              <span className="text-[10px]">↗</span>
                            </a>
                          ) : (
                            <span
                              key={i}
                              className="text-xs font-semibold bg-white border border-gray-200 text-gray-800 px-3 py-1.5 rounded-lg"
                            >
                              {src.name}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-400">
                        No streaming platforms listed yet.
                      </p>
                    )}
                  </div>
                </>
              )}

              {/* Personal Watchlist & Editable Rating / Review Box */}
              <form
                onSubmit={handleSaveMyEntry}
                className="bg-blue-50/50 border border-blue-100 rounded-2xl p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-gray-900">
                    {myEntry ? 'Your Watchlist Entry & Review' : 'Add to Your Watchlist & Rate'}
                  </h3>

                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setVisibility('public')}
                      className={`px-2.5 py-1 rounded-full font-medium ${
                        visibility === 'public'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-gray-600 border border-gray-200'
                      }`}
                    >
                      🌐 Public
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibility('private')}
                      className={`px-2.5 py-1 rounded-full font-medium ${
                        visibility === 'private'
                          ? 'bg-gray-900 text-white'
                          : 'bg-white text-gray-600 border border-gray-200'
                      }`}
                    >
                      🔒 Private
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
                    <select
                      value={watchStatus}
                      onChange={(e) => setWatchStatus(e.target.value as WatchStatus)}
                      className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs sm:text-sm"
                    >
                      <option value="plan_to_watch">Plan to Watch</option>
                      <option value="watching">Watching</option>
                      <option value="completed">Completed</option>
                      <option value="dropped">Dropped</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                      <span>Your Rating</span>
                      <span className="text-amber-600 font-bold">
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ChipAutocomplete
                    label="Your Categories for This Title"
                    placeholder="Add personal categories..."
                    options={CATEGORY_PRESETS}
                    selected={userCategories}
                    onChange={setUserCategories}
                    chipColor="amber"
                  />
                  <ChipAutocomplete
                    label="Your Personal Tags"
                    placeholder="Add tags (rewatch, favorite...)"
                    options={TAG_PRESETS}
                    selected={userTags}
                    onChange={setUserTags}
                    lowercase
                    chipColor="indigo"
                  />
                </div>

                {/* Add Platform Name (or YouTube link) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-gray-700">
                      Add Where You Watched (Platform Name — Link only for YouTube)
                    </label>
                    <button
                      type="button"
                      onClick={() => setUserSources((prev) => [...prev, { name: '', url: '' }])}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      + Add Platform
                    </button>
                  </div>
                  <datalist id="detail-source-presets">
                    {SOURCE_PRESETS.map((src) => (
                      <option key={src} value={src} />
                    ))}
                  </datalist>
                  {userSources.map((src, idx) => {
                    const isYt = src.name.trim().toLowerCase() === 'youtube';
                    return (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          list="detail-source-presets"
                          value={src.name}
                          onChange={(e) =>
                            setUserSources((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      name: e.target.value,
                                      url:
                                        e.target.value.trim().toLowerCase() === 'youtube'
                                          ? item.url
                                          : '',
                                    }
                                  : item
                              )
                            )
                          }
                          placeholder="Platform (e.g. Netflix, YouTube)"
                          className={`${
                            isYt ? 'col-span-5' : 'col-span-11'
                          } bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs`}
                        />
                        {isYt && (
                          <input
                            type="url"
                            value={src.url}
                            onChange={(e) =>
                              setUserSources((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, url: e.target.value } : item
                                )
                              )
                            }
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="col-span-6 bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setUserSources((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="col-span-1 text-gray-400 hover:text-red-500 font-bold"
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Your Review
                  </label>
                  <textarea
                    rows={2}
                    value={personalReview}
                    onChange={(e) => setPersonalReview(e.target.value)}
                    placeholder="Write your thoughts..."
                    className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs sm:text-sm"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl disabled:opacity-50 transition"
                  >
                    {saving ? 'Saving...' : myEntry ? 'Update My Entry' : '+ Save to My List'}
                  </button>
                </div>
              </form>

              {/* Public Community Reviews & Ratings List */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-gray-900">
                  Community Reviews &amp; Ratings ({media.reviews?.length || 0})
                </h3>

                {media.reviews?.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    No public reviews yet. Be the first to share your rating!
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {media.reviews.map((rev, idx) => (
                      <div
                        key={idx}
                        className="bg-gray-50 border border-gray-200 rounded-xl p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectUser?.(rev.username);
                            }}
                            className="group/user flex items-center gap-2 text-left hover:opacity-85 transition"
                            title={`View @${rev.username}'s public watchlist`}
                          >
                            {rev.avatarUrl && !brokenAvatars[rev.username] ? (
                                <img
                                    src={rev.avatarUrl}
                                    alt={rev.username}
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                    setBrokenAvatars((prev) => ({ ...prev, [rev.username]: true }))
                                    }
                                    className="w-6 h-6 rounded-full object-cover ring-1 ring-gray-200 group-hover/user:ring-blue-500"
                                />
                                ) : (
                                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center group-hover/user:bg-blue-600 group-hover/user:text-white transition">
                                    {rev.username?.[0]?.toUpperCase()}
                                </div>
                                )}
                            <span className="text-xs font-bold text-gray-900 group-hover/user:text-blue-600 group-hover/user:underline">
                              @{rev.username}
                            </span>
                            <span className="text-[10px] text-blue-600 font-medium opacity-0 group-hover/user:opacity-100 transition">
                              View list →
                            </span>
                          </button>
                          {rev.rating > 0 && (
                            <span className="text-xs font-bold text-amber-600">
                              ★ {rev.rating.toFixed(1)}/10
                            </span>
                          )}
                        </div>

                        {rev.review && (
                          <p className="text-xs text-gray-700 leading-relaxed">{rev.review}</p>
                        )}

                        {(rev.categories?.length > 0 || rev.tags?.length > 0) && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {rev.categories?.map((c) => (
                              <span
                                key={c}
                                className="text-[10px] bg-amber-100/70 text-amber-800 px-2 py-0.5 rounded"
                              >
                                {c}
                              </span>
                            ))}
                            {rev.tags?.map((t) => (
                              <span
                                key={t}
                                className="text-[10px] bg-indigo-100/70 text-indigo-700 px-2 py-0.5 rounded"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}