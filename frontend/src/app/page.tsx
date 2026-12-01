'use client';

import { useEffect, useState, useCallback } from 'react';
import AuthModal, { AuthUser } from '@/components/AuthModal';

const API = process.env.NEXT_PUBLIC_API_URL;

type MediaType = 'movie' | 'series' | 'anime' | 'documentary';
type WatchStatus = 'plan_to_watch' | 'watching' | 'completed' | 'dropped';

interface MediaItem {
  _id: string;
  title: string;
  type: MediaType;
  category: string;
  tags: string[];
  status: WatchStatus;
  rating: number;
  isPublic: boolean;
  isAdminPick?: boolean;
  notes: string;
  updatedAt: string;
  user?: {
    _id: string;
    username: string;
    role?: 'user' | 'admin';
  };
}

interface FilterMeta {
  categories: { name: string; count: number }[];
  tags: { name: string; count: number }[];
  curators: { username: string; role: string; count: number }[];
}

const DEFAULT_CATEGORIES = [
  'Action',
  'Sci-Fi',
  'Thriller',
  'Drama',
  'Comedy',
  'Anime',
  'Horror',
  'Documentary',
];

const STATUS_LABELS: Record<WatchStatus, string> = {
  plan_to_watch: 'Plan to Watch',
  watching: 'Watching',
  completed: 'Completed',
  dropped: 'Dropped',
};

export default function MoviePlatformDashboard() {
  // Auth state (optional for browsing, required to save/add)
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string>('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [authPrompt, setAuthPrompt] = useState('');

  // View tab: 'discover' (Public Community) | 'mine' (Personal Watchlist)
  const [activeView, setActiveView] = useState<'discover' | 'mine'>('discover');

  // Public discovery state & filters
  const [publicItems, setPublicItems] = useState<MediaItem[]>([]);
  const [filterMeta, setFilterMeta] = useState<FilterMeta>({
    categories: [],
    tags: [],
    curators: [],
  });
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedTag, setSelectedTag] = useState('all');
  const [selectedCurator, setSelectedCurator] = useState('all');
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'recent' | 'rating'>('recent');
  const [loadingPublic, setLoadingPublic] = useState(true);

  // Personal watchlist state
  const [myItems, setMyItems] = useState<MediaItem[]>([]);
  const [myStatusFilter, setMyStatusFilter] = useState('all');
  const [loadingMine, setLoadingMine] = useState(false);

  // Add new movie/watchlist entry form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<MediaType>('movie');
  const [category, setCategory] = useState('Sci-Fi');
  const [customCategory, setCustomCategory] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [status, setStatus] = useState<WatchStatus>('completed');
  const [rating, setRating] = useState<number>(8.5);
  const [isPublic, setIsPublic] = useState<boolean>(true);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Hydrate saved session on client without blocking initial public render
  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const openAuthModal = (mode: 'login' | 'register', prompt = '') => {
    setAuthModalMode(mode);
    setAuthPrompt(prompt);
    setAuthModalOpen(true);
  };

  // Fetch dynamic categories, tags, and curators created by users + admin
  const fetchFilterMeta = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/media/filters`);
      if (res.ok) {
        const data = await res.json();
        setFilterMeta(data);
      }
    } catch {
      // Ignore silent filter meta error
    }
  }, []);

  // Fetch public discovery feed
  const fetchPublicFeed = useCallback(async () => {
    setLoadingPublic(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (selectedCategory !== 'all') params.append('category', selectedCategory);
      if (selectedTag !== 'all') params.append('tag', selectedTag);
      if (selectedCurator !== 'all') params.append('curator', selectedCurator);
      if (minRating > 0) params.append('minRating', String(minRating));
      params.append('sort', sortBy);

      const res = await fetch(`${API}/api/media/discover?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setPublicItems(data);
      }
    } catch {
      setErrorMsg('Cannot reach backend server.');
    } finally {
      setLoadingPublic(false);
    }
  }, [search, selectedCategory, selectedTag, selectedCurator, minRating, sortBy]);

  // Fetch logged-in user's personal watchlist (public + private)
  const fetchMyWatchlist = useCallback(async () => {
    if (!token) return;
    setLoadingMine(true);
    try {
      const params = new URLSearchParams();
      if (myStatusFilter !== 'all') params.append('status', myStatusFilter);

      const res = await fetch(`${API}/api/media/mine?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMyItems(data);
      }
    } catch {
      setErrorMsg('Failed to load your watchlist.');
    } finally {
      setLoadingMine(false);
    }
  }, [token, myStatusFilter]);

  useEffect(() => {
    fetchFilterMeta();
  }, [fetchFilterMeta]);

  useEffect(() => {
    fetchPublicFeed();
  }, [fetchPublicFeed]);

  useEffect(() => {
    if (token) fetchMyWatchlist();
  }, [token, fetchMyWatchlist]);

  // Add new title to MongoDB
  const handleAddMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      openAuthModal('login', 'Sign in or create an account to save titles to your watchlist.');
      return;
    }

    const finalCategory =
      category === '__custom__' ? customCategory.trim() : category.trim();
    if (!title.trim() || !finalCategory) return;

    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await fetch(`${API}/api/media`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          type,
          category: finalCategory,
          tags: tagsInput,
          status,
          rating,
          isPublic,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'Failed to add title');
        return;
      }

      setTitle('');
      setCustomCategory('');
      setTagsInput('');
      setNotes('');
      setShowAddForm(false);
      setBannerMsg(
        isPublic
          ? `"${data.title}" added and published to ${data.category}!`
          : `"${data.title}" saved privately to your watchlist.`
      );
      setTimeout(() => setBannerMsg(''), 4000);

      fetchFilterMeta();
      fetchPublicFeed();
      fetchMyWatchlist();
    } catch {
      setErrorMsg('Cannot reach backend server.');
    } finally {
      setSubmitting(false);
    }
  };

  // Save another user's or admin's public pick into your own watchlist
  const handleSaveToMyList = async (item: MediaItem) => {
    if (!token) {
      openAuthModal(
        'register',
        `Sign in or create an account to save "${item.title}" to your personal watchlist.`
      );
      return;
    }

    try {
      const res = await fetch(`${API}/api/media`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: item.title,
          type: item.type,
          category: item.category,
          tags: item.tags,
          status: 'plan_to_watch',
          rating: 0,
          isPublic: false,
          notes: item.user?.username ? `Saved from @${item.user.username}'s list` : '',
        }),
      });
      if (res.ok) {
        setBannerMsg(`Saved "${item.title}" to your Plan to Watch list!`);
        setTimeout(() => setBannerMsg(''), 3500);
        fetchMyWatchlist();
      }
    } catch {
      setErrorMsg('Failed to save item.');
    }
  };

  // Update status or public/private visibility on user's own entry
  const handleUpdateMyItem = async (id: string, updates: Partial<MediaItem>) => {
    try {
      const res = await fetch(`${API}/api/media/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updates),
      });
      if (res.ok) {
        const updated = await res.json();
        setMyItems((prev) => prev.map((it) => (it._id === id ? updated : it)));
        fetchFilterMeta();
        fetchPublicFeed();
      }
    } catch {
      setErrorMsg('Failed to update entry.');
    }
  };

  const handleDeleteMyItem = async (id: string) => {
    try {
      const res = await fetch(`${API}/api/media/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setMyItems((prev) => prev.filter((it) => it._id !== id));
        fetchFilterMeta();
        fetchPublicFeed();
      }
    } catch {
      setErrorMsg('Failed to delete entry.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
    setMyItems([]);
    setActiveView('discover');
    setShowAddForm(false);
  };

  // Merge built-in categories with any custom categories users/admin added
  const categoryOptions = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...filterMeta.categories.map((c) => c.name)])
  );

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Overlay Auth Modal (Only opens when user clicks Sign In / Register or Save) */}
      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        promptMessage={authPrompt}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(newToken, newUser) => {
          setToken(newToken);
          setUser(newUser);
        }}
      />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 sm:px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight">
                CineTaste Watchlist
              </h1>
              <p className="text-xs text-gray-500 hidden sm:block">
                Discover movies &amp; shows curated by real watchlists &amp; ratings
              </p>
            </div>

            {/* Public Discover vs My Watchlist Switcher */}
            <nav className="flex bg-gray-100 p-1 rounded-xl text-xs sm:text-sm">
              <button
                type="button"
                onClick={() => setActiveView('discover')}
                className={`px-3 py-1.5 rounded-lg font-medium transition ${
                  activeView === 'discover'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Explore Community
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    openAuthModal('login', 'Sign in to view and manage your personal watchlist.');
                    return;
                  }
                  setActiveView('mine');
                }}
                className={`px-3 py-1.5 rounded-lg font-medium transition ${
                  activeView === 'mine'
                    ? 'bg-white text-gray-900 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                My Watchlist {user ? `(${myItems.length})` : ''}
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  openAuthModal('login', 'Sign in or create an account to add titles & share lists.');
                  return;
                }
                setShowAddForm((prev) => !prev);
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-lg transition"
            >
              {showAddForm ? 'Close Form' : '+ Add Title'}
            </button>

            {user ? (
              <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
                <span className="text-xs font-medium text-gray-700 hidden md:inline">
                  @{user.username}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs font-medium text-gray-600 hover:text-red-600 px-2.5 py-1.5 rounded-lg border border-gray-200 hover:border-red-200 transition"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="text-xs sm:text-sm font-medium text-gray-700 hover:text-gray-900 px-3 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 transition"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="text-xs sm:text-sm font-medium text-blue-600 hover:text-blue-700 px-3 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 transition hidden sm:inline-block"
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        {bannerMsg && (
          <div className="bg-green-50 border border-green-200 text-green-700 text-sm px-4 py-3 rounded-xl">
            {bannerMsg}
          </div>
        )}
        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-xl">
            {errorMsg}
          </div>
        )}

        {/* Collapsible Add Movie / Show Form (Only for Logged-In Users) */}
        {showAddForm && user && (
          <section className="bg-white border border-blue-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-gray-900">
                Add Movie, Series, or Anime to Your List
              </h2>
              <label className="flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Make public in this category (let others discover your taste)</span>
              </label>
            </div>

            <form onSubmit={handleAddMedia} className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-gray-600 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Interstellar, Dark, Monster"
                  className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-gray-600 mb-1">Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as MediaType)}
                  className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                >
                  <option value="movie">Movie</option>
                  <option value="series">Series</option>
                  <option value="anime">Anime</option>
                  <option value="documentary">Documentary</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-gray-600 mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="__custom__">+ Custom Category...</option>
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Personal Rating (0–10)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>

              {category === '__custom__' && (
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    New Category Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="e.g. Cyberpunk, Korean Thriller"
                    className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}

              <div className={category === '__custom__' ? 'sm:col-span-5' : 'sm:col-span-5'}>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="mind-bending, time-travel, plot-twist"
                  className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-gray-600 mb-1">Watch Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as WatchStatus)}
                  className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                >
                  <option value="completed">Completed</option>
                  <option value="watching">Watching</option>
                  <option value="plan_to_watch">Plan to Watch</option>
                  <option value="dropped">Dropped</option>
                </select>
              </div>

              <div className={category === '__custom__' ? 'sm:col-span-9' : 'sm:col-span-9'}>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Why do you recommend it? (visible to others if public)"
                  className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg text-sm disabled:opacity-50 transition"
                >
                  {submitting ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ==================== VIEW 1: PUBLIC DISCOVERY DASHBOARD ==================== */}
        {activeView === 'discover' ? (
          <div className="space-y-5">
            {/* Search & Taste Filter Panel */}
            <section className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-5">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search movies, categories, or tags..."
                    className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="md:col-span-3">
                  <select
                    value={selectedCurator}
                    onChange={(e) => setSelectedCurator(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-blue-600"
                  >
                    <option value="all">All Lists (Users &amp; Admin)</option>
                    <option value="admin">★ Admin Picks Only</option>
                    {filterMeta.curators.map((c) => (
                      <option key={c.username} value={c.username}>
                        @{c.username} ({c.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    value={minRating}
                    onChange={(e) => setMinRating(Number(e.target.value))}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-blue-600"
                  >
                    <option value={0}>Any Rating</option>
                    <option value={7}>7.0+ ★</option>
                    <option value={8}>8.0+ ★</option>
                    <option value={9}>9.0+ ★</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'recent' | 'rating')}
                    className="w-full bg-white border border-gray-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-blue-600"
                  >
                    <option value="recent">Sort: Latest</option>
                    <option value="rating">Sort: Top Rated</option>
                  </select>
                </div>
              </div>

              {/* Dynamic Categories Kept by Users & Admin */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  Categories Kept by Community &amp; Admin
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                      selectedCategory === 'all'
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    All Categories
                  </button>
                  {filterMeta.categories.map((cat) => (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() =>
                        setSelectedCategory((prev) => (prev === cat.name ? 'all' : cat.name))
                      }
                      className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                        selectedCategory === cat.name
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {cat.name} <span className="opacity-70">({cat.count})</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Tags Kept by Community & Admin */}
              {filterMeta.tags.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    Popular Tags
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {filterMeta.tags.map((t) => (
                      <button
                        key={t.name}
                        type="button"
                        onClick={() =>
                          setSelectedTag((prev) => (prev === t.name ? 'all' : t.name))
                        }
                        className={`px-2.5 py-0.5 rounded-md text-xs transition ${
                          selectedTag === t.name
                            ? 'bg-indigo-600 text-white font-medium'
                            : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                        }`}
                      >
                        #{t.name} ({t.count})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Active Taste Filter Reset Bar */}
              {(selectedCategory !== 'all' ||
                selectedTag !== 'all' ||
                selectedCurator !== 'all' ||
                minRating > 0 ||
                search.trim()) && (
                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                  <span className="text-gray-500">
                    Showing filtered recommendations
                    {selectedCurator !== 'all' && ` from ${selectedCurator}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setSelectedCategory('all');
                      setSelectedTag('all');
                      setSelectedCurator('all');
                      setMinRating(0);
                    }}
                    className="text-blue-600 font-medium hover:underline"
                  >
                    Clear all filters
                  </button>
                </div>
              )}
            </section>

            {/* Public Recommendations Grid */}
            {loadingPublic ? (
              <p className="text-sm text-gray-500 text-center py-12">
                Loading community recommendations...
              </p>
            ) : publicItems.length === 0 ? (
              <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-12 text-center space-y-2">
                <p className="text-sm font-medium text-gray-700">
                  No public watchlists match these filters yet.
                </p>
                <p className="text-xs text-gray-500">
                  Be the first to add a title in this category and share your rating!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {publicItems.map((item) => (
                  <article
                    key={item._id}
                    className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-gray-300 transition"
                  >
                    <div className="space-y-2.5">
                      {/* Top Badges: Category, Type, Rating */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setSelectedCategory(item.category)}
                            className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100"
                          >
                            {item.category}
                          </button>
                          <span className="text-[11px] uppercase font-medium px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                            {item.type}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md">
                          ★ {item.rating}/10
                        </span>
                      </div>

                      <h3 className="font-bold text-gray-900 text-base leading-snug">
                        {item.title}
                      </h3>

                      {item.notes && (
                        <p className="text-xs text-gray-600 leading-relaxed">{item.notes}</p>
                      )}

                      {item.tags?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {item.tags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => setSelectedTag(tag)}
                              className="text-[11px] text-gray-500 bg-gray-100 hover:bg-gray-200 px-2 py-0.5 rounded"
                            >
                              #{tag}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Footer: Curator Taste Link + Save to My List */}
                    <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                      {item.isAdminPick || item.user?.role === 'admin' ? (
                        <button
                          type="button"
                          onClick={() => setSelectedCurator('admin')}
                          className="text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 px-2.5 py-1 rounded-md"
                        >
                          ★ Admin Pick
                        </button>
                      ) : item.user?.username ? (
                        <button
                          type="button"
                          onClick={() => setSelectedCurator(item.user!.username)}
                          title="Filter by this user's public watchlist"
                          className="text-xs font-medium text-gray-600 hover:text-blue-600"
                        >
                          List by <span className="font-semibold">@{item.user.username}</span>
                        </button>
                      ) : (
                        <span />
                      )}

                      {item.user?._id !== user?.id && (
                        <button
                          type="button"
                          onClick={() => handleSaveToMyList(item)}
                          className="text-xs font-semibold text-blue-600 hover:text-blue-800 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 transition"
                        >
                          + Save
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* ==================== VIEW 2: PERSONAL WATCHLIST ==================== */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(['all', 'plan_to_watch', 'watching', 'completed', 'dropped'] as const).map(
                  (tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setMyStatusFilter(tab)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                        myStatusFilter === tab
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      {tab === 'all' ? 'All My Items' : STATUS_LABELS[tab]}
                    </button>
                  )
                )}
              </div>
            </div>

            {loadingMine ? (
              <p className="text-sm text-gray-500 text-center py-10">Loading your watchlist...</p>
            ) : myItems.length === 0 ? (
              <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-10 text-center text-sm text-gray-500">
                Your personal watchlist is empty. Click <strong>+ Add Title</strong> or save picks from{' '}
                <strong>Explore Community</strong>!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myItems.map((item) => (
                  <div
                    key={item._id}
                    className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                            {item.category}
                          </span>
                          <span className="text-[11px] uppercase px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                            {item.type}
                          </span>
                        </div>

                        {/* Public / Private Visibility Toggle per Item */}
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateMyItem(item._id, { isPublic: !item.isPublic })
                          }
                          className={`text-xs font-medium px-2.5 py-0.5 rounded-full border transition ${
                            item.isPublic
                              ? 'bg-green-50 text-green-700 border-green-200'
                              : 'bg-gray-100 text-gray-600 border-gray-200'
                          }`}
                        >
                          {item.isPublic ? '🌐 Public' : '🔒 Private'}
                        </button>
                      </div>

                      <h3 className="font-bold text-gray-900 text-base">{item.title}</h3>
                      {item.notes && <p className="text-xs text-gray-600">{item.notes}</p>}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-gray-100 gap-2">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          handleUpdateMyItem(item._id, { status: e.target.value as WatchStatus })
                        }
                        className="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-medium text-gray-700"
                      >
                        <option value="plan_to_watch">Plan to Watch</option>
                        <option value="watching">Watching</option>
                        <option value="completed">Completed</option>
                        <option value="dropped">Dropped</option>
                      </select>

                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-amber-600">
                          ★ {item.rating}/10
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteMyItem(item._id)}
                          className="text-xs font-medium text-red-500 hover:text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}