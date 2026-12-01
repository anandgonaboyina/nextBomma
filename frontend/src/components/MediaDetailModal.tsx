'use client';

import { useState, useEffect, useMemo } from 'react';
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
  STATUS_LABELS,
  TAG_PRESETS,
  TYPE_LABELS,
  UserProfile,
  WatchlistEntry,
  WatchStatus,
} from '@/data/presets';

const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(/\/$/, '');

type ReviewSortKey = 'latest' | 'oldest' | 'worth' | 'worst';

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

  // Mobile View Tab ('info' | 'reviews')
  const [mobileTab, setMobileTab] = useState<'info' | 'reviews'>('info');

  // Review Section Controls
  const [reviewSort, setReviewSort] = useState<ReviewSortKey>('latest');
  const [isEditingMyReview, setIsEditingMyReview] = useState(false);
  const [showAdvancedEntryFields, setShowAdvancedEntryFields] = useState(false);

  // Personal Watchlist / Rating / Review state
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
    setMobileTab('info');
    setIsEditingMyReview(false);
    setShowAdvancedEntryFields(false);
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
      setWatchStatus('completed');
      setVisibility('public');
      setPersonalRating(8);
      setPersonalReview('');
      setUserCategories(media.categories?.slice(0, 3) || []);
      setUserTags(media.tags?.slice(0, 3) || []);
      setUserSources([]);
    }
  }, [myEntry, myVisibility, media]);

  // Identify current user's public review in media.reviews
  const myPublicReview = useMemo(() => {
    if (!media?.reviews || !currentUser) return null;
    const currentId = String((currentUser as { id?: string; _id?: string })._id || (currentUser as { id?: string }).id || '');
    return (
      media.reviews.find(
        (r) =>
          (currentId && String(r.user) === currentId) ||
          (currentUser.username && r.username?.toLowerCase() === currentUser.username.toLowerCase())
      ) || null
    );
  }, [media?.reviews, currentUser]);

  // Sort other users' reviews (Latest, Oldest, Worth = highest rating, Worst = lowest rating)
  const otherSortedReviews = useMemo(() => {
    if (!media?.reviews) return [];
    const currentId = String((currentUser as { id?: string; _id?: string })._id || (currentUser as { id?: string }).id || '');

    const filtered = media.reviews.filter((r) => {
      if (!currentUser) return true;
      const isMine =
        (currentId && String(r.user) === currentId) ||
        (currentUser.username && r.username?.toLowerCase() === currentUser.username.toLowerCase());
      return !isMine;
    });

    const withTime = filtered.map((rev, idx) => ({
      rev,
      idx,
      time: rev.updatedAt ? new Date(rev.updatedAt).getTime() : idx,
      rating: typeof rev.rating === 'number' ? rev.rating : 0,
    }));

    withTime.sort((a, b) => {
      if (reviewSort === 'worth') {
        if (b.rating !== a.rating) return b.rating - a.rating;
        return b.time - a.time;
      }
      if (reviewSort === 'worst') {
        if (a.rating !== b.rating) return a.rating - b.rating;
        return b.time - a.time;
      }
      if (reviewSort === 'oldest') {
        return a.time - b.time;
      }
      // 'latest'
      return b.time - a.time;
    });

    return withTime.map((x) => x.rev);
  }, [media?.reviews, currentUser, reviewSort]);

  if (!mediaId) return null;

  const hasSavedEntry = Boolean(myEntry || myPublicReview);

  const refreshDetail = async () => {
    const res = await fetch(`${API}/api/media/${mediaId}`);
    if (res.ok) setMedia(await res.json());
  };

  const handleSaveMyEntry = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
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

      setIsEditingMyReview(false);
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

  const renderUserAvatar = (username: string, avatarUrl?: string) => {
    if (avatarUrl && !brokenAvatars[username]) {
      return (
        <img
          src={avatarUrl}
          alt={username}
          referrerPolicy="no-referrer"
          onError={() =>
            setBrokenAvatars((prev) => ({ ...prev, [username]: true }))
          }
          className="w-7 h-7 rounded-full object-cover ring-1 ring-gray-300 shrink-0"
        />
      );
    }
    return (
      <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
        {username?.[0]?.toUpperCase() || '?'}
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-2.5 sm:p-5 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="nb-modal relative w-full max-w-5xl bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] md:h-[86vh] flex flex-col"
      >
        {/* Top-Right Floating Controls (Admin Edit + Close) */}
        <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
          {isAdmin && media && (
            <button
              type="button"
              onClick={() => setAdminMode((prev) => !prev)}
              className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow-md cursor-pointer"
            >
              {adminMode ? 'Exit Admin' : '✎ Admin'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="w-9 h-9 rounded-full bg-black/75 hover:bg-black text-white border border-white/25 backdrop-blur-md shadow-lg flex items-center justify-center text-sm font-bold transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {loading || !media ? (
          <div className="p-16 text-center text-sm text-gray-500">Loading details...</div>
        ) : (
          /* Two-column split on Desktop/Tablet (md:grid-cols-12); stacked + tab switcher on Mobile */
          <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-12 overflow-y-auto md:overflow-hidden">
            {/* ================================================================ */}
            {/* LEFT SECTION: STICKY POSTER + INFO & DIRECT RATING/SAVE          */}
            {/* ================================================================ */}
            <div className="md:col-span-5 md:border-r md:border-gray-200 flex flex-col md:h-full md:overflow-y-auto">
              {/* Sticky Poster Banner */}
              <div className="sticky top-0 z-20 shrink-0 relative h-48 sm:h-56 w-full bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 overflow-hidden">
                {media.bannerUrl && (
                  <img
                    src={media.bannerUrl}
                    alt={media.title}
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/15" />

                <div className="absolute bottom-3.5 left-4 right-4 text-white space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded bg-blue-600">
                      {TYPE_LABELS[media.type]}
                    </span>
                    {media.releaseYear && (
                      <span className="text-[11px] bg-white/20 backdrop-blur-xs px-2 py-0.5 rounded">
                        {media.releaseYear}
                      </span>
                    )}
                    {media.countryOfOrigin && (
                      <span className="text-[11px] bg-white/20 backdrop-blur-xs px-2 py-0.5 rounded">
                        {media.countryOfOrigin}
                      </span>
                    )}
                    {media.isAdminPick && (
                      <span className="text-[10px] font-semibold bg-purple-600 px-2 py-0.5 rounded-full">
                        ★ Admin Pick
                      </span>
                    )}
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <h2 className="text-xl sm:text-2xl font-extrabold leading-tight line-clamp-2">
                      {media.title}
                    </h2>
                    <div className="bg-black/70 backdrop-blur-xs px-2.5 py-1 rounded-xl border border-white/15 text-right shrink-0">
                      <span className="text-amber-400 font-extrabold text-base">
                        ★ {media.averageRating > 0 ? media.averageRating.toFixed(1) : 'N/A'}
                      </span>
                      <span className="block text-[10px] text-gray-300">
                        {media.totalRatings} {media.totalRatings === 1 ? 'rating' : 'ratings'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Mobile-Only Info vs Reviews Tab Bar */}
              <div className="md:hidden sticky top-48 sm:top-56 z-20 bg-white border-b border-gray-200 px-4 py-2">
                <div className="grid grid-cols-2 bg-gray-100 p-1 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setMobileTab('info')}
                    className={`py-1.5 rounded-lg transition ${
                      mobileTab === 'info' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                    }`}
                  >
                    Info &amp; Rate
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileTab('reviews')}
                    className={`py-1.5 rounded-lg transition ${
                      mobileTab === 'reviews' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                    }`}
                  >
                    Reviews ({media.reviews?.length || 0})
                  </button>
                </div>
              </div>

              {/* Left Section Scrollable Info & Direct Rating/Save Box */}
              <div
                className={`p-4 sm:p-5 space-y-4 ${
                  mobileTab === 'reviews' ? 'hidden md:block' : 'block'
                }`}
              >
                {msg && (
                  <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 text-xs font-medium p-2.5 rounded-xl">
                    {msg}
                  </div>
                )}
                {err && (
                  <div className="bg-red-500/15 border border-red-500/30 text-red-500 text-xs font-medium p-2.5 rounded-xl">
                    {err}
                  </div>
                )}

                {adminMode && isAdmin ? (
                  /* ADMIN MASTER EDIT FORM */
                  <form
                    onSubmit={handleAdminSave}
                    className="bg-purple-50/70 border border-purple-200 rounded-2xl p-4 space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-purple-900">
                        Admin Catalog Editor
                      </h3>
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-purple-900">
                        <input
                          type="checkbox"
                          checked={adminPick}
                          onChange={(e) => setAdminPick(e.target.checked)}
                        />
                        Admin Pick
                      </label>
                    </div>

                    <div className="space-y-2.5">
                      <input
                        type="text"
                        required
                        value={adminTitle}
                        onChange={(e) => setAdminTitle(e.target.value)}
                        placeholder="Title"
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={adminType}
                          onChange={(e) => setAdminType(e.target.value as MediaType)}
                          className="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <option value="movie">Movie</option>
                          <option value="anime">Anime</option>
                          <option value="web_series">Web Series</option>
                        </select>
                        <input
                          type="number"
                          value={adminYear}
                          onChange={(e) => setAdminYear(e.target.value)}
                          placeholder="Year"
                          className="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>

                    <ChipAutocomplete
                      label="Languages"
                      placeholder="Add languages..."
                      options={LANGUAGE_PRESETS}
                      selected={adminLanguages}
                      onChange={setAdminLanguages}
                    />
                    <ChipAutocomplete
                      label="Country"
                      placeholder="Country..."
                      options={COUNTRY_PRESETS}
                      selected={adminCountry}
                      onChange={setAdminCountry}
                      singleSelect
                      chipColor="emerald"
                    />
                    <ChipAutocomplete
                      label="Categories"
                      placeholder="Categories..."
                      options={CATEGORY_PRESETS}
                      selected={adminCategories}
                      onChange={setAdminCategories}
                      chipColor="amber"
                    />
                    <ChipAutocomplete
                      label="Tags"
                      placeholder="Tags..."
                      options={TAG_PRESETS}
                      selected={adminTags}
                      onChange={setAdminTags}
                      lowercase
                      chipColor="indigo"
                    />

                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-gray-700">
                        YouTube URL or Banner Image
                      </label>
                      <input
                        type="url"
                        value={adminBannerUrl}
                        onChange={(e) => {
                          setAdminBannerUrl(e.target.value);
                          setAdminBannerPublicId('');
                        }}
                        placeholder="https://www.youtube.com/watch?v=..."
                        className="w-full bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAdminBannerFile}
                        disabled={uploadingAdminBanner}
                        className="text-xs text-gray-600"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        onClick={handleAdminDelete}
                        className="text-xs font-semibold text-red-600 hover:underline"
                      >
                        Delete Title
                      </button>
                      <button
                        type="submit"
                        disabled={saving || uploadingAdminBanner}
                        className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg"
                      >
                        {saving ? 'Saving...' : 'Publish'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    {/* Metadata Chips: Languages, Categories, Tags */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-gray-500">Languages:</span>
                        {media.languages?.map((lang) => (
                          <span
                            key={lang}
                            className="text-[11px] font-medium bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full"
                          >
                            {lang}
                          </span>
                        ))}
                      </div>

                      {media.categories?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-gray-500">Genres:</span>
                          {media.categories.map((cat) => (
                            <span
                              key={cat}
                              className="text-[11px] font-medium bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      )}

                      {media.tags?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-gray-500">Tags:</span>
                          {media.tags.map((t) => (
                            <span
                              key={t}
                              className="text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Legal Where to Watch Platforms */}
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-1.5">
                      <h3 className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                        Available On
                      </h3>
                      {media.sources?.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {media.sources.map((src, i) => {
                            const isSafeYouTube =
                              src.url && Boolean(extractYouTubeVideoId(src.url));
                            return isSafeYouTube ? (
                              <a
                                key={i}
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold bg-red-500/15 border border-red-500/30 hover:bg-red-500/25 text-red-500 px-2.5 py-1 rounded-lg transition"
                              >
                                <span>▶ {src.name}</span>
                                <span className="text-[9px]">↗</span>
                              </a>
                            ) : (
                              <span
                                key={i}
                                className="text-[11px] font-semibold bg-white border border-gray-200 text-gray-800 px-2.5 py-1 rounded-lg"
                              >
                                {src.name}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-[11px] text-gray-400">No platforms listed yet.</p>
                      )}
                    </div>

                    {/* Direct User Rating & Watchlist Save Box */}
                    <form
                      onSubmit={handleSaveMyEntry}
                      className="bg-blue-50/50 border border-blue-100 rounded-2xl p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-gray-900">
                          {hasSavedEntry ? 'Your Watchlist & Rating' : 'Rate & Save to List'}
                        </h3>

                        <div className="flex items-center gap-1.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => setVisibility('public')}
                            className={`px-2 py-0.5 rounded-full font-semibold cursor-pointer ${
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
                            className={`px-2 py-0.5 rounded-full font-semibold cursor-pointer ${
                              visibility === 'private'
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-gray-600 border border-gray-200'
                            }`}
                          >
                            🔒 Private
                          </button>
                        </div>
                      </div>

                      {/* Watch Status + Rating Slider */}
                      <div className="grid grid-cols-2 gap-2.5 items-center">
                        <div>
                          <label className="block text-[10px] font-semibold text-gray-500 mb-1">
                            Status
                          </label>
                          <select
                            value={watchStatus}
                            onChange={(e) => setWatchStatus(e.target.value as WatchStatus)}
                            className="w-full bg-white border border-gray-300 rounded-xl px-2.5 py-1.5 text-xs"
                          >
                            <option value="plan_to_watch">Plan to Watch</option>
                            <option value="watching">Watching</option>
                            <option value="completed">Completed</option>
                            <option value="dropped">Dropped</option>
                          </select>
                        </div>

                        <div>
                          <div className="flex justify-between text-[11px] font-semibold text-gray-700 mb-1">
                            <span>Your Rating</span>
                            <span className="text-amber-500 font-extrabold">
                              ★ {personalRating.toFixed(1)}/10
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={10}
                            step={0.5}
                            value={personalRating}
                            onChange={(e) => setPersonalRating(Number(e.target.value))}
                            className="w-full accent-blue-600"
                          />
                        </div>
                      </div>

                      {/* Optional Custom Categories/Tags/Platform Toggle */}
                      <div>
                        <button
                          type="button"
                          onClick={() => setShowAdvancedEntryFields((p) => !p)}
                          className="text-[11px] font-semibold text-blue-600 hover:underline"
                        >
                          {showAdvancedEntryFields
                            ? '− Hide personal tags & platform'
                            : '+ Customize personal tags & platform'}
                        </button>

                        {showAdvancedEntryFields && (
                          <div className="mt-2.5 space-y-2.5 pt-2.5 border-t border-gray-200">
                            <ChipAutocomplete
                              label="Your Categories"
                              placeholder="Add categories..."
                              options={CATEGORY_PRESETS}
                              selected={userCategories}
                              onChange={setUserCategories}
                              chipColor="amber"
                            />
                            <ChipAutocomplete
                              label="Your Tags"
                              placeholder="Add tags..."
                              options={TAG_PRESETS}
                              selected={userTags}
                              onChange={setUserTags}
                              lowercase
                              chipColor="indigo"
                            />
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-medium text-gray-600">
                                  Platform Watched On
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setUserSources((prev) => [...prev, { name: '', url: '' }])
                                  }
                                  className="text-[11px] font-semibold text-blue-600"
                                >
                                  + Add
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
                                  <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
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
                                                    e.target.value.trim().toLowerCase() ===
                                                    'youtube'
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
                                      } bg-white border border-gray-300 rounded-lg px-2.5 py-1 text-xs`}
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
                                        placeholder="YouTube URL"
                                        className="col-span-6 bg-white border border-gray-300 rounded-lg px-2.5 py-1 text-xs"
                                      />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setUserSources((prev) =>
                                          prev.filter((_, i) => i !== idx)
                                        )
                                      }
                                      className="col-span-1 text-gray-400 hover:text-red-500 font-bold"
                                    >
                                      ×
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Save / Update Rating Button */}
                      <button
                        type="submit"
                        disabled={saving}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 rounded-xl disabled:opacity-50 transition cursor-pointer"
                      >
                        {saving
                          ? 'Saving...'
                          : hasSavedEntry
                            ? 'Update Rating & List'
                            : '+ Rate & Save to My List'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>

            {/* ================================================================ */}
            {/* RIGHT SECTION: REVIEWS, WRITE/EDIT INLINE & SORTING              */}
            {/* ================================================================ */}
            <div
              className={`md:col-span-7 flex flex-col md:h-full md:overflow-hidden ${
                mobileTab === 'info' ? 'hidden md:flex' : 'flex'
              }`}
            >
              {/* Sticky Reviews Header + Sorting Controls (Latest / Oldest / Worth / Worst) */}
              <div className="px-4 sm:px-6 pt-4 pb-3 md:pt-14 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-gray-900">
                    Reviews &amp; Ratings ({media.reviews?.length || 0})
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Community verdicts sorted by rating or recency
                  </p>
                </div>

                {/* Sort Pills: Latest | Oldest | Worth | Worst */}
                <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-[11px] font-semibold">
                  {(
                    [
                      { id: 'latest', label: 'Latest' },
                      { id: 'oldest', label: 'Oldest' },
                      { id: 'worth', label: 'Worth ★' },
                      { id: 'worst', label: 'Worst' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setReviewSort(opt.id)}
                      className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                        reviewSort === opt.id
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrollable Reviews Feed */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3.5">
                {/* 1. WRITE REVIEW COMPOSER (Shown ONLY when user hasn't saved/reviewed yet) */}
                {!hasSavedEntry && (
                  <form
                    onSubmit={handleSaveMyEntry}
                    className="bg-blue-50/50 border border-blue-100 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900">
                        Write a Review &amp; Rate
                      </span>
                      <span className="text-xs font-extrabold text-amber-500">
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
                      className="w-full accent-blue-600"
                    />

                    <textarea
                      rows={2}
                      value={personalReview}
                      onChange={(e) => setPersonalReview(e.target.value)}
                      placeholder={
                        currentUser
                          ? `Share what you thought about ${media.title}...`
                          : 'Sign in to post your rating and review...'
                      }
                      className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs sm:text-sm"
                    />

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-gray-500">
                        {visibility === 'public'
                          ? '🌐 Posting publicly to community reviews'
                          : '🔒 Saving privately to your list'}
                      </span>
                      <button
                        type="submit"
                        disabled={saving}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-1.5 rounded-xl disabled:opacity-50 transition cursor-pointer"
                      >
                        {saving ? 'Posting...' : 'Post Review'}
                      </button>
                    </div>
                  </form>
                )}

                {/* 2. PINNED CURRENT USER REVIEW CARD AT THE TOP (With Edit Button Only for Owner) */}
                {currentUser && hasSavedEntry && (
                  <div className="bg-blue-50/60 border-2 border-blue-500/40 rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {renderUserAvatar(
                          currentUser.username,
                          myPublicReview?.avatarUrl || currentUser.avatar?.url
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-gray-900 truncate">
                              @{currentUser.username}
                            </span>
                            <span className="text-[10px] font-bold bg-blue-600 text-white px-1.5 py-0.5 rounded">
                              Your Review
                            </span>
                            {visibility === 'private' && (
                              <span className="text-[10px] font-semibold bg-gray-200 text-gray-700 px-1.5 py-0.5 rounded">
                                🔒 Private
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-gray-500">
                            {STATUS_LABELS[watchStatus]}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-extrabold text-amber-500">
                          ★ {(myPublicReview?.rating ?? personalRating).toFixed(1)}/10
                        </span>
                        {!isEditingMyReview && (
                          <button
                            type="button"
                            onClick={() => setIsEditingMyReview(true)}
                            className="text-[11px] font-bold bg-white hover:bg-gray-100 text-blue-600 border border-gray-200 px-2.5 py-1 rounded-lg transition cursor-pointer"
                          >
                            ✎ Edit
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditingMyReview ? (
                      <form onSubmit={handleSaveMyEntry} className="space-y-2.5 pt-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-gray-700">Edit Rating</span>
                          <span className="font-extrabold text-amber-500">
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
                          className="w-full accent-blue-600"
                        />
                        <textarea
                          rows={3}
                          value={personalReview}
                          onChange={(e) => setPersonalReview(e.target.value)}
                          placeholder="Write or update your review..."
                          className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs sm:text-sm"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditingMyReview(false);
                              setPersonalReview(
                                myPublicReview?.review ?? myEntry?.personalReview ?? ''
                              );
                              setPersonalRating(
                                myPublicReview?.rating ?? myEntry?.personalRating ?? 8
                              );
                            }}
                            className="px-3 py-1 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={saving}
                            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg disabled:opacity-50 cursor-pointer"
                          >
                            {saving ? 'Saving...' : 'Save Changes'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        {(myPublicReview?.review || personalReview) ? (
                          <p className="text-xs sm:text-sm text-gray-800 leading-relaxed">
                            {myPublicReview?.review || personalReview}
                          </p>
                        ) : (
                          <p className="text-xs italic text-gray-400">
                            You rated this title without writing a text review. Click{' '}
                            <strong>Edit</strong> to add your thoughts.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* 3. OTHER COMMUNITY REVIEWS LIST */}
                {otherSortedReviews.length === 0 && !hasSavedEntry ? (
                  <div className="bg-gray-50 border border-dashed border-gray-200 rounded-2xl p-8 text-center">
                    <p className="text-xs sm:text-sm font-semibold text-gray-600">
                      No reviews yet for {media.title}.
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      Be the first to rate and share your verdict above!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {otherSortedReviews.map((rev, idx) => (
                      <div
                        key={`${rev.username}-${idx}`}
                        className="bg-gray-50 border border-gray-200 rounded-xl p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectUser?.(rev.username);
                            }}
                            className="group/user flex items-center gap-2 text-left hover:opacity-85 transition cursor-pointer"
                            title={`View @${rev.username}'s public watchlist`}
                          >
                            {renderUserAvatar(rev.username, rev.avatarUrl)}
                            <span className="text-xs font-bold text-gray-900 group-hover/user:text-blue-600 group-hover/user:underline">
                              @{rev.username}
                            </span>
                            <span className="text-[10px] text-blue-600 font-medium opacity-0 group-hover/user:opacity-100 transition">
                              View list →
                            </span>
                          </button>

                          {rev.rating > 0 && (
                            <span
                              className={`text-xs font-extrabold px-2 py-0.5 rounded-md ${
                                rev.rating >= 7.5
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : rev.rating <= 4.5
                                    ? 'bg-red-500/15 text-red-500'
                                    : 'text-amber-500'
                              }`}
                            >
                              ★ {rev.rating.toFixed(1)}/10
                            </span>
                          )}
                        </div>

                        {rev.review && (
                          <p className="text-xs sm:text-[13px] text-gray-700 leading-relaxed">
                            {rev.review}
                          </p>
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