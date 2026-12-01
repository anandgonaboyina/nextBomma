'use client';

import { useEffect, useState, useCallback } from 'react';
import AuthModal from '@/components/AuthModal';
import AddMediaModal from '@/components/AddMediaModal';
import MediaDetailModal from '@/components/MediaDetailModal';
import ProfileSettingsModal from '@/components/ProfileSettingsModal';
import BottomPillNav, { NavTabKey } from '@/components/BottomPillNav';
import {
  MediaItem,
  MediaType,
  STATUS_LABELS,
  TYPE_LABELS,
  UserProfile,
  WatchlistEntry,
} from '@/data/presets';

const API = process.env.NEXT_PUBLIC_API_URL;

interface FilterMeta {
  categories: { name: string; count: number }[];
  tags: { name: string; count: number }[];
  languages: { name: string; count: number }[];
  years: { year: number; count: number }[];
  curators: { username: string; avatarUrl?: string; count: number }[];
}

export default function NextBommaDashboard() {
  // Auth & Full User Profile state
  const [token, setToken] = useState<string>('');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState('');

  // Full-Page View Switch ('explore' | 'lists')
  const [pageView, setPageView] = useState<'explore' | 'lists'>('explore');
  const [listVisibilityTab, setListVisibilityTab] = useState<'public' | 'private'>('public');
  const [listSearchQuery, setListSearchQuery] = useState('');

  // Modal states
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'preferences' | 'account'>('preferences');

  // Top "Picked For Your Taste" Header Row
  const [topTasteItems, setTopTasteItems] = useState<MediaItem[]>([]);

  // Discovery Grid, Dynamic Filters & Pagination
  const [items, setItems] = useState<MediaItem[]>([]);
  const [filterMeta, setFilterMeta] = useState<FilterMeta>({
    categories: [],
    tags: [],
    languages: [],
    years: [],
    curators: [],
  });

  const [activeType, setActiveType] = useState<'all' | MediaType>('all');
  const [search, setSearch] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedTag, setSelectedTag] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedCurator, setSelectedCurator] = useState('all');
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'taste' | 'rating' | 'recent' | 'year'>('taste');

  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [appliedPrefs, setAppliedPrefs] = useState<{
    languages: string[];
    categories: string[];
    tags: string[];
  }>({ languages: ['English'], categories: [], tags: [] });

  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  // Load saved session & fetch full /api/users/me (preferences, avatar, publicList, privateList)
  const fetchFullProfile = useCallback(async (authToken: string) => {
    if (!authToken) return;
    try {
      const res = await fetch(`${API}/api/users/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data: UserProfile = await res.json();
        setProfile(data);
        localStorage.setItem(
          'user',
          JSON.stringify({
            id: data._id,
            username: data.username,
            email: data.email,
            role: data.role,
          })
        );
      } else if (res.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setToken('');
        setProfile(null);
        setPageView('explore');
      }
    } catch {
      // Ignore silent offline error
    }
  }, []);

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken) {
      setToken(savedToken);
      if (savedUser) setProfile(JSON.parse(savedUser));
      fetchFullProfile(savedToken);
    }
  }, [fetchFullProfile]);

  const fetchFilterMeta = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/media/filters`);
      if (res.ok) setFilterMeta(await res.json());
    } catch {
      // Ignore silent error
    }
  }, []);

  const fetchTopTaste = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API}/api/media/discover?sort=taste&minRating=7&limit=6&page=1`, {
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        setTopTasteItems(data.items || []);
        if (data.appliedPreferences) setAppliedPrefs(data.appliedPreferences);
      }
    } catch {
      // Ignore silent error
    }
  }, [token]);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '12',
        sort: sortBy,
      });
      if (activeType !== 'all') params.append('type', activeType);
      if (search.trim()) params.append('search', search.trim());
      if (selectedLanguage !== 'all') params.append('language', selectedLanguage);
      if (selectedCategory !== 'all') params.append('category', selectedCategory);
      if (selectedTag !== 'all') params.append('tag', selectedTag);
      if (selectedYear !== 'all') params.append('year', selectedYear);
      if (selectedCurator !== 'all') params.append('curator', selectedCurator);
      if (minRating > 0) params.append('minRating', String(minRating));

      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API}/api/media/discover?${params.toString()}`, {
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setTotalPages(data.totalPages || 1);
        setTotalItems(data.totalItems || 0);
        if (data.appliedPreferences) setAppliedPrefs(data.appliedPreferences);
      }
    } finally {
      setLoading(false);
    }
  }, [
    page,
    sortBy,
    activeType,
    search,
    selectedLanguage,
    selectedCategory,
    selectedTag,
    selectedYear,
    selectedCurator,
    minRating,
    token,
  ]);

  useEffect(() => {
    fetchFilterMeta();
  }, [fetchFilterMeta]);

  useEffect(() => {
    fetchTopTaste();
  }, [fetchTopTaste]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const updateFilter = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const requireAuth = (prompt: string) => {
    setAuthPrompt(prompt);
    setAuthModalOpen(true);
  };

  const findUserEntryForMedia = (
    mId: string | null
  ): { entry: WatchlistEntry | null; visibility: 'public' | 'private' } => {
    if (!mId || !profile) return { entry: null, visibility: 'public' };
    const pub = profile.publicList?.find((e) => e.media?._id === mId);
    if (pub) return { entry: pub, visibility: 'public' };
    const priv = profile.privateList?.find((e) => e.media?._id === mId);
    if (priv) return { entry: priv, visibility: 'private' };
    return { entry: null, visibility: 'public' };
  };

  const activeEntryInfo = findUserEntryForMedia(selectedMediaId);

  const handleBottomNav = (tab: NavTabKey) => {
    if (tab === 'explore') {
      setPageView('explore');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!token || !profile) {
      requireAuth('Sign in or create an account to add titles and manage your watchlists.');
      return;
    }
    if (tab === 'add') {
      setAddModalOpen(true);
    } else if (tab === 'lists') {
      setPageView('lists');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRemoveWatchlistEntry = async (entryId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) return;
    try {
      const res = await fetch(`${API}/api/users/watchlist/${entryId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        showToast('Removed from watchlist');
        fetchFullProfile(token);
        fetchCatalog();
        fetchTopTaste();
      }
    } catch {
      // Ignore error
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setProfile(null);
    setPageView('explore');
  };

  // Filtered items for full-body My Lists view
  const rawMyEntries: WatchlistEntry[] =
    (listVisibilityTab === 'public' ? profile?.publicList : profile?.privateList) || [];

  const filteredMyEntries = rawMyEntries.filter((entry) => {
    if (!entry.media) return false;
    if (activeType !== 'all' && entry.media.type !== activeType) return false;
    const q = listSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.media.title?.toLowerCase().includes(q) ||
      entry.categories?.some((c) => c.toLowerCase().includes(q)) ||
      entry.tags?.some((t) => t.toLowerCase().includes(q)) ||
      entry.media.languages?.some((l) => l.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 pb-28">
      {/* Modals */}
      <AuthModal
        isOpen={authModalOpen}
        promptMessage={authPrompt}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(newToken, loggedUser) => {
          setToken(newToken);
          setProfile(loggedUser);
          fetchFullProfile(newToken);
        }}
      />

      <AddMediaModal
        isOpen={addModalOpen}
        token={token}
        onClose={() => setAddModalOpen(false)}
        onSaved={(message) => {
          showToast(message);
          fetchFilterMeta();
          fetchTopTaste();
          fetchCatalog();
          if (token) fetchFullProfile(token);
        }}
      />

      <MediaDetailModal
        mediaId={selectedMediaId}
        token={token}
        currentUser={profile}
        myEntry={activeEntryInfo.entry}
        myVisibility={activeEntryInfo.visibility}
        onClose={() => setSelectedMediaId(null)}
        onRequireAuth={(msg) => {
          setSelectedMediaId(null);
          requireAuth(msg);
        }}
        onUpdated={(message) => {
          if (message) showToast(message);
          fetchFilterMeta();
          fetchTopTaste();
          fetchCatalog();
          if (token) fetchFullProfile(token);
        }}
      />

      <ProfileSettingsModal
        isOpen={settingsModalOpen}
        initialTab={settingsTab}
        token={token}
        profile={profile}
        onClose={() => setSettingsModalOpen(false)}
        onProfileUpdated={() => {
          fetchFullProfile(token);
          fetchTopTaste();
          fetchCatalog();
        }}
        onLogout={handleLogout}
      />

      {/* Top Header: Brand (Left), Section Switcher (Center), Profile / Sign In (Top Right) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-gray-200 px-4 sm:px-6 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => setPageView('explore')}
            className="text-left focus:outline-none"
          >
            <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight">
              Next<span className="text-blue-600">Bomma</span>
            </h1>
            <p className="hidden sm:block text-[11px] text-gray-500">
              Find your next Movie, Anime &amp; Web Series
            </p>
          </button>

          {/* Section Switcher: All / Movies / Anime / Web Series */}
          <div className="order-3 sm:order-2 w-full sm:w-auto flex justify-center bg-gray-100 p-1 rounded-xl text-xs sm:text-sm font-semibold">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'movie', label: 'Movies' },
                { id: 'anime', label: 'Anime' },
                { id: 'web_series', label: 'Web Series' },
              ] as const
            ).map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => updateFilter(() => setActiveType(sec.id))}
                className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg transition ${
                  activeType === sec.id
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {sec.label}
              </button>
            ))}
          </div>

          {/* Top-Right Profile / Settings / Sign In */}
          <div className="order-2 sm:order-3 flex items-center gap-2">
            {profile ? (
              <button
                type="button"
                onClick={() => {
                  setSettingsTab('preferences');
                  setSettingsModalOpen(true);
                }}
                className="flex items-center gap-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-full pl-1.5 pr-3 py-1 transition"
              >
                {profile.avatar?.url ? (
                  <img
                    src={profile.avatar.url}
                    alt={profile.username}
                    className="w-7 h-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
                    {profile.username?.[0]?.toUpperCase()}
                  </span>
                )}
                <span className="text-xs font-bold text-gray-800 max-w-[110px] truncate">
                  @{profile.username}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => requireAuth('Sign in or register to build your NextBomma watchlist.')}
                className="bg-gray-900 hover:bg-gray-800 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-full transition"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {toastMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs sm:text-sm font-medium px-4 py-3 rounded-xl">
            {toastMsg}
          </div>
        )}

        {/* ===================================================================== */}
        {/* VIEW 1: FULL-BODY MY WATCHLISTS PAGE (PUBLIC & PRIVATE WITH BANNERS)  */}
        {/* ===================================================================== */}
        {pageView === 'lists' && profile ? (
          <section className="space-y-5">
            <div className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-gray-900">
                  @{profile.username}&apos;s Watchlists
                </h2>
                <p className="text-xs text-gray-500">
                  Click any card to update your rating, review, tags, or switch between Public &amp; Private.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setListVisibilityTab('public')}
                    className={`px-3.5 py-1.5 rounded-lg transition ${
                      listVisibilityTab === 'public'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    🌐 Public ({profile.publicList?.length || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setListVisibilityTab('private')}
                    className={`px-3.5 py-1.5 rounded-lg transition ${
                      listVisibilityTab === 'private'
                        ? 'bg-gray-900 text-white shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    🔒 Private ({profile.privateList?.length || 0})
                  </button>
                </div>

                <input
                  type="text"
                  value={listSearchQuery}
                  onChange={(e) => setListSearchQuery(e.target.value)}
                  placeholder="Filter my list by title, tag, language..."
                  className="bg-gray-50 border border-gray-300 rounded-xl px-3.5 py-2 text-xs sm:text-sm w-full sm:w-64 focus:bg-white focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            {filteredMyEntries.length === 0 ? (
              <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-12 text-center space-y-2">
                <p className="text-sm font-semibold text-gray-700">
                  No titles found in your {listVisibilityTab} watchlist.
                </p>
                <p className="text-xs text-gray-500">
                  Tap <strong>+ Add</strong> in the bottom dock or save any card from{' '}
                  <strong>Explore</strong>.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredMyEntries.map((entry) => {
                  const item = entry.media;
                  return (
                    <article
                      key={entry._id}
                      onClick={() => setSelectedMediaId(item._id)}
                      className="group cursor-pointer bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs hover:shadow-lg hover:border-blue-300 transition flex flex-col justify-between"
                    >
                      <div>
                        {/* Exact Same Banner Header as Dashboard */}
                        <div className="relative h-44 w-full bg-gradient-to-br from-slate-800 via-slate-700 to-blue-900 overflow-hidden">
                          {item.bannerUrl && (
                            <img
                              src={item.bannerUrl}
                              alt={item.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                          )}

                          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                            <span className="bg-black/75 text-white text-[10px] uppercase font-bold px-2 py-0.5 rounded">
                              {TYPE_LABELS[item.type]}
                            </span>
                            <span className="bg-blue-600/90 text-white text-[10px] font-semibold px-2 py-0.5 rounded">
                              {STATUS_LABELS[entry.watchStatus]}
                            </span>
                          </div>

                          <div className="absolute top-2.5 right-2.5 bg-black/80 text-amber-400 text-xs font-extrabold px-2.5 py-1 rounded-lg">
                            ★ {entry.personalRating > 0 ? entry.personalRating.toFixed(1) : 'Unrated'}
                          </div>
                        </div>

                        {/* Card Details */}
                        <div className="p-4 space-y-2.5">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-bold text-gray-900 text-base line-clamp-1 group-hover:text-blue-600">
                                {item.title}
                              </h3>
                              {item.releaseYear && (
                                <span className="text-xs text-gray-400 font-medium shrink-0">
                                  {item.releaseYear}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                              {item.languages?.join(', ')}
                              {item.countryOfOrigin ? ` • ${item.countryOfOrigin}` : ''}
                            </p>
                          </div>

                          {entry.personalReview && (
                            <p className="text-xs text-gray-600 italic line-clamp-2">
                              &ldquo;{entry.personalReview}&rdquo;
                            </p>
                          )}

                          {/* Personal Categories & Tags */}
                          <div className="flex flex-wrap gap-1">
                            {(entry.categories?.length ? entry.categories : item.categories)
                              ?.slice(0, 3)
                              .map((cat) => (
                                <span
                                  key={cat}
                                  className="text-[11px] font-medium bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full"
                                >
                                  {cat}
                                </span>
                              ))}
                            {(entry.tags?.length ? entry.tags : item.tags)
                              ?.slice(0, 3)
                              .map((t) => (
                                <span
                                  key={t}
                                  className="text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded"
                                >
                                  #{t}
                                </span>
                              ))}
                          </div>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-xs">
                        <span className="text-blue-600 font-semibold">Edit Rating / Review →</span>
                        <button
                          type="button"
                          onClick={(e) => handleRemoveWatchlistEntry(entry._id, e)}
                          className="text-gray-400 hover:text-red-600 font-medium"
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          /* ===================================================================== */
          /* VIEW 2: FULL-BODY EXPLORE DISCOVERY DASHBOARD                         */
          /* ===================================================================== */
          <>
            {/* TOP TASTE HEADER CARDS */}
            {topTasteItems.length > 0 && (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-gray-900">
                      Top Rated For Your Taste
                    </h2>
                    <p className="text-xs text-gray-500">
                      Prioritizing{' '}
                      <span className="font-medium text-gray-700">
                        {appliedPrefs.languages.join(', ')}
                      </span>
                      {appliedPrefs.categories.length > 0 &&
                        ` • ${appliedPrefs.categories.join(', ')}`}
                    </p>
                  </div>
                  {profile && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsTab('preferences');
                        setSettingsModalOpen(true);
                      }}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Edit Taste Preferences →
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {topTasteItems.map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => setSelectedMediaId(item._id)}
                      className="group text-left bg-white border border-gray-200 rounded-xl overflow-hidden shadow-xs hover:shadow-md hover:border-blue-300 transition flex flex-col"
                    >
                      <div className="relative h-28 w-full bg-gradient-to-br from-slate-800 to-blue-900 overflow-hidden">
                        {item.bannerUrl && (
                          <img
                            src={item.bannerUrl}
                            alt={item.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        )}
                        <span className="absolute top-2 right-2 bg-black/75 text-amber-400 text-[11px] font-bold px-2 py-0.5 rounded-md">
                          ★ {item.averageRating.toFixed(1)}
                        </span>
                      </div>
                      <div className="p-2.5 space-y-1 flex-1 flex flex-col justify-between">
                        <p className="text-xs font-bold text-gray-900 line-clamp-1 group-hover:text-blue-600">
                          {item.title}
                        </p>
                        <p className="text-[10px] text-gray-500 truncate">
                          {TYPE_LABELS[item.type]} • {item.languages?.[0]}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* MULTI-FILTER & DYNAMIC RATING BAR */}
            <section className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                <div className="lg:col-span-4">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => updateFilter(() => setSearch(e.target.value))}
                    placeholder="Search title, category, tag, language, country..."
                    className="w-full bg-gray-50 border border-gray-300 rounded-xl px-3.5 py-2 text-sm focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={selectedLanguage}
                    onChange={(e) => updateFilter(() => setSelectedLanguage(e.target.value))}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs sm:text-sm"
                  >
                    <option value="all">All Languages</option>
                    {filterMeta.languages.map((l) => (
                      <option key={l.name} value={l.name}>
                        {l.name} ({l.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={selectedYear}
                    onChange={(e) => updateFilter(() => setSelectedYear(e.target.value))}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs sm:text-sm"
                  >
                    <option value="all">All Years</option>
                    {filterMeta.years.map((y) => (
                      <option key={y.year} value={String(y.year)}>
                        {y.year} ({y.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={selectedCurator}
                    onChange={(e) => updateFilter(() => setSelectedCurator(e.target.value))}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs sm:text-sm"
                  >
                    <option value="all">All Lists &amp; Users</option>
                    <option value="admin">★ Admin Picks</option>
                    {filterMeta.curators.map((c) => (
                      <option key={c.username} value={c.username}>
                        @{c.username} ({c.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    value={sortBy}
                    onChange={(e) =>
                      updateFilter(() =>
                        setSortBy(e.target.value as 'taste' | 'rating' | 'recent' | 'year')
                      )
                    }
                    className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs sm:text-sm"
                  >
                    <option value="taste">Sort: Your Taste</option>
                    <option value="rating">Sort: Highest Rated</option>
                    <option value="recent">Sort: Newly Added</option>
                    <option value="year">Sort: Release Year</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center pt-1 border-t border-gray-100">
                <div className="lg:col-span-3">
                  <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                    <span>Minimum Rating</span>
                    <span className="text-amber-600 font-bold">
                      {minRating > 0 ? `★ ${minRating.toFixed(1)}+` : 'Any (0–10)'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={10}
                    step={0.5}
                    value={minRating}
                    onChange={(e) => updateFilter(() => setMinRating(Number(e.target.value)))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div className="lg:col-span-9 space-y-2">
                  {filterMeta.categories.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-gray-400 mr-1">
                        Categories:
                      </span>
                      {filterMeta.categories.slice(0, 14).map((cat) => (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() =>
                            updateFilter(() =>
                              setSelectedCategory((prev) => (prev === cat.name ? 'all' : cat.name))
                            )
                          }
                          className={`px-2.5 py-0.5 rounded-full text-xs border transition ${
                            selectedCategory === cat.name
                              ? 'bg-amber-600 text-white border-amber-600 font-medium'
                              : 'bg-amber-50/70 text-amber-900 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {cat.name} ({cat.count})
                        </button>
                      ))}
                    </div>
                  )}

                  {filterMeta.tags.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-gray-400 mr-1">Tags:</span>
                      {filterMeta.tags.slice(0, 16).map((t) => (
                        <button
                          key={t.name}
                          type="button"
                          onClick={() =>
                            updateFilter(() =>
                              setSelectedTag((prev) => (prev === t.name ? 'all' : t.name))
                            )
                          }
                          className={`px-2 py-0.5 rounded-md text-xs transition ${
                            selectedTag === t.name
                              ? 'bg-indigo-600 text-white font-medium'
                              : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                          }`}
                        >
                          #{t.name} ({t.count})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {(activeType !== 'all' ||
                selectedLanguage !== 'all' ||
                selectedCategory !== 'all' ||
                selectedTag !== 'all' ||
                selectedYear !== 'all' ||
                selectedCurator !== 'all' ||
                minRating > 0 ||
                search.trim()) && (
                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                  <span className="text-gray-500">Showing {totalItems} matching titles</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateFilter(() => {
                        setActiveType('all');
                        setSearch('');
                        setSelectedLanguage('all');
                        setSelectedCategory('all');
                        setSelectedTag('all');
                        setSelectedYear('all');
                        setSelectedCurator('all');
                        setMinRating(0);
                      })
                    }
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    Reset all filters
                  </button>
                </div>
              )}
            </section>

            {/* MAIN PAGINATED MEDIA GRID */}
            {loading ? (
              <div className="py-16 text-center text-sm text-gray-500">Loading catalog...</div>
            ) : items.length === 0 ? (
              <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-12 text-center space-y-2">
                <p className="text-sm font-semibold text-gray-700">
                  No titles match your current filters.
                </p>
                <p className="text-xs text-gray-500">
                  Tap <strong>+ Add</strong> in the bottom bar to contribute this title to
                  NextBomma!
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {items.map((item) => (
                    <article
                      key={item._id}
                      onClick={() => setSelectedMediaId(item._id)}
                      className="group cursor-pointer bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs hover:shadow-lg hover:border-blue-300 transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative h-44 w-full bg-gradient-to-br from-slate-800 via-slate-700 to-blue-900 overflow-hidden">
                          {item.bannerUrl && (
                            <img
                              src={item.bannerUrl}
                              alt={item.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                            />
                          )}

                          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                            <span className="bg-black/75 text-white text-[10px] uppercase font-bold px-2 py-0.5 rounded">
                              {TYPE_LABELS[item.type]}
                            </span>
                            {item.isAdminPick && (
                              <span className="bg-purple-600 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                                ★ Admin Pick
                              </span>
                            )}
                          </div>

                          <div className="absolute top-2.5 right-2.5 bg-black/80 text-amber-400 text-xs font-extrabold px-2.5 py-1 rounded-lg">
                            ★ {item.averageRating > 0 ? item.averageRating.toFixed(1) : 'New'}
                          </div>
                        </div>

                        <div className="p-4 space-y-2.5">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-bold text-gray-900 text-base line-clamp-1 group-hover:text-blue-600">
                                {item.title}
                              </h3>
                              {item.releaseYear && (
                                <span className="text-xs text-gray-400 font-medium shrink-0">
                                  {item.releaseYear}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                              {item.languages?.join(', ')}
                              {item.countryOfOrigin ? ` • ${item.countryOfOrigin}` : ''}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {item.categories?.slice(0, 3).map((cat) => (
                              <span
                                key={cat}
                                className="text-[11px] font-medium bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full"
                              >
                                {cat}
                              </span>
                            ))}
                            {item.tags?.slice(0, 3).map((t) => (
                              <span
                                key={t}
                                className="text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                        <span>
                          {item.reviews?.length || 0}{' '}
                          {item.reviews?.length === 1 ? 'review' : 'reviews'}
                        </span>
                        <span className="text-blue-600 font-semibold group-hover:translate-x-0.5 transition">
                          View Details →
                        </span>
                      </div>
                    </article>
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-4">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                    >
                      ← Previous
                    </button>
                    <span className="text-xs sm:text-sm font-medium text-gray-600">
                      Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalItems}{' '}
                      titles)
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                    >
                      Next →
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>

      {/* Fixed Floating Bottom Pill Navbar (Explore / + Add / My Lists) */}
      <BottomPillNav
        activeTab={addModalOpen ? 'add' : pageView}
        onSelect={handleBottomNav}
      />
    </div>
  );
}