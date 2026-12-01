'use client';

import { useState, useEffect } from 'react';
import ChipAutocomplete from './ChipAutocomplete';
import {
  CATEGORY_PRESETS,
  LANGUAGE_PRESETS,
  STATUS_LABELS,
  TAG_PRESETS,
  TYPE_LABELS,
  UserProfile,
  WatchlistEntry,
} from '@/data/presets';

const API = process.env.NEXT_PUBLIC_API_URL;

interface ProfileSettingsModalProps {
  isOpen: boolean;
  initialTab?: 'lists' | 'preferences' | 'account';
  token: string;
  profile: UserProfile | null;
  onClose: () => void;
  onProfileUpdated: () => void;
  onOpenMediaDetail: (mediaId: string) => void;
  onLogout: () => void;
}

export default function ProfileSettingsModal({
  isOpen,
  initialTab = 'lists',
  token,
  profile,
  onClose,
  onProfileUpdated,
  onOpenMediaDetail,
  onLogout,
}: ProfileSettingsModalProps) {
  const [tab, setTab] = useState<'lists' | 'preferences' | 'account'>(initialTab);
  const [listVisibilityTab, setListVisibilityTab] = useState<'public' | 'private'>('public');
  const [listFilterQuery, setListFilterQuery] = useState('');

  // Preferences state
  const [prefLanguages, setPrefLanguages] = useState<string[]>(['English']);
  const [prefCategories, setPrefCategories] = useState<string[]>([]);
  const [prefTags, setPrefTags] = useState<string[]>([]);

  // Avatar upload state
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    setTab(initialTab);
    setMsg('');
    setErr('');
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (profile?.preferences) {
      setPrefLanguages(
        profile.preferences.languages?.length ? profile.preferences.languages : ['English']
      );
      setPrefCategories(profile.preferences.categories || []);
      setPrefTags(profile.preferences.tags || []);
    }
  }, [profile]);

  if (!isOpen || !profile) return null;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setErr('');
    setMsg('');

    try {
      const formData = new FormData();
      formData.append('avatar', file);

      const res = await fetch(`${API}/api/users/avatar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.message || 'Failed to update profile photo');
        return;
      }
      setMsg('Profile photo updated (old image cleaned up automatically).');
      onProfileUpdated();
    } catch {
      setErr('Avatar upload failed.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      const res = await fetch(`${API}/api/users/settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          languages: prefLanguages.length > 0 ? prefLanguages : ['English'],
          categories: prefCategories,
          tags: prefTags,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.message || 'Failed to save preferences');
        return;
      }
      setMsg('Taste preferences saved! Dashboard recommendations updated.');
      onProfileUpdated();
    } catch {
      setErr('Cannot reach server.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    setMsg('');
    try {
      const res = await fetch(`${API}/api/users/change-password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.message || 'Password change failed');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setMsg('Password updated successfully.');
    } catch {
      setErr('Cannot reach server.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    try {
      const res = await fetch(`${API}/api/users/watchlist/${entryId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        onProfileUpdated();
      }
    } catch {
      setErr('Failed to remove item.');
    }
  };

  const activeList: WatchlistEntry[] =
    (listVisibilityTab === 'public' ? profile.publicList : profile.privateList) || [];

  const filteredEntries = activeList.filter((entry) => {
    if (!entry.media) return false;
    const q = listFilterQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.media.title?.toLowerCase().includes(q) ||
      entry.categories?.some((c) => c.toLowerCase().includes(q)) ||
      entry.tags?.some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl bg-white border border-gray-200 rounded-2xl shadow-2xl p-6 space-y-5 my-8 max-h-[90vh] overflow-y-auto"
      >
        {/* Header with Avatar */}
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3.5">
            {profile.avatar?.url ? (
              <img
                src={profile.avatar.url}
                alt={profile.username}
                className="w-12 h-12 rounded-full object-cover border border-gray-200"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-blue-600 text-white font-bold text-lg flex items-center justify-center">
                {profile.username?.[0]?.toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-gray-900">@{profile.username}</h2>
                {profile.role === 'admin' && (
                  <span className="text-[11px] font-bold bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                    ADMIN
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500">{profile.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="text-xs font-medium text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg border border-red-200"
            >
              Logout
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 bg-gray-100 p-1 rounded-xl text-xs sm:text-sm font-medium">
          <button
            type="button"
            onClick={() => setTab('lists')}
            className={`py-2 rounded-lg transition ${
              tab === 'lists' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
            }`}
          >
            My Watchlists ({(profile.publicList?.length || 0) + (profile.privateList?.length || 0)})
          </button>
          <button
            type="button"
            onClick={() => setTab('preferences')}
            className={`py-2 rounded-lg transition ${
              tab === 'preferences' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
            }`}
          >
            Taste Preferences
          </button>
          <button
            type="button"
            onClick={() => setTab('account')}
            className={`py-2 rounded-lg transition ${
              tab === 'account' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
            }`}
          >
            Avatar &amp; Password
          </button>
        </div>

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

        {/* ==================== TAB 1: PUBLIC & PRIVATE WATCHLISTS ==================== */}
        {tab === 'lists' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setListVisibilityTab('public')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    listVisibilityTab === 'public'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-gray-600 border-gray-200'
                  }`}
                >
                  🌐 Public List ({profile.publicList?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setListVisibilityTab('private')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    listVisibilityTab === 'private'
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-white text-gray-600 border-gray-200'
                  }`}
                >
                  🔒 Private List ({profile.privateList?.length || 0})
                </button>
              </div>

              <input
                type="text"
                value={listFilterQuery}
                onChange={(e) => setListFilterQuery(e.target.value)}
                placeholder="Filter by title, category, or tag (e.g. rewatch)..."
                className="bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs w-full sm:w-64"
              />
            </div>

            {filteredEntries.length === 0 ? (
              <div className="border border-dashed border-gray-300 rounded-xl p-8 text-center text-xs text-gray-500">
                No entries in your {listVisibilityTab} list matching this filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredEntries.map((entry) => (
                  <div
                    key={entry._id}
                    className="border border-gray-200 rounded-xl p-4 flex flex-col justify-between space-y-3 hover:border-blue-300 transition"
                  >
                    <div
                      onClick={() => {
                        onClose();
                        onOpenMediaDetail(entry.media._id);
                      }}
                      className="cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                          {TYPE_LABELS[entry.media.type]} • {STATUS_LABELS[entry.watchStatus]}
                        </span>
                        <span className="text-xs font-bold text-amber-600">
                          ★ {entry.personalRating.toFixed(1)}/10
                        </span>
                      </div>

                      <h4 className="font-bold text-gray-900 text-sm hover:text-blue-600">
                        {entry.media.title}
                      </h4>

                      {entry.personalReview && (
                        <p className="text-xs text-gray-600 line-clamp-2">{entry.personalReview}</p>
                      )}

                      <div className="flex flex-wrap gap-1 pt-1">
                        {entry.categories?.map((c) => (
                          <span
                            key={c}
                            className="text-[10px] bg-amber-50 text-amber-800 px-2 py-0.5 rounded"
                          >
                            {c}
                          </span>
                        ))}
                        {entry.tags?.map((t) => (
                          <span
                            key={t}
                            className="text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenMediaDetail(entry.media._id);
                        }}
                        className="text-blue-600 font-semibold hover:underline"
                      >
                        Edit Rating / Review
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveEntry(entry._id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: TASTE PREFERENCES ==================== */}
        {tab === 'preferences' && (
          <form onSubmit={handleSavePreferences} className="space-y-4">
            <p className="text-xs text-gray-500">
              Your top dashboard row and search results automatically prioritize titles matching
              your preferred languages (default: English), categories, and tags.
            </p>

            <ChipAutocomplete
              label="Preferred Languages"
              placeholder="Search and add languages..."
              options={LANGUAGE_PRESETS}
              selected={prefLanguages}
              onChange={setPrefLanguages}
              chipColor="blue"
            />

            <ChipAutocomplete
              label="Favorite Categories / Genres"
              placeholder="Search comedy, thriller, anime, sci-fi..."
              options={CATEGORY_PRESETS}
              selected={prefCategories}
              onChange={setPrefCategories}
              chipColor="amber"
            />

            <ChipAutocomplete
              label="Favorite Tags"
              placeholder="Search mind-bending, rewatch, slow-burn..."
              options={TAG_PRESETS}
              selected={prefTags}
              onChange={setPrefTags}
              lowercase
              chipColor="indigo"
            />

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-5 py-2 rounded-xl disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </form>
        )}

        {/* ==================== TAB 3: AVATAR & PASSWORD ==================== */}
        {tab === 'account' && (
          <div className="space-y-6">
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-gray-900">Profile Picture (Cloudinary)</h3>
              <p className="text-xs text-gray-500">
                Uploading a new photo saves it to <code>media-watchlist/user-profiles</code> and
                automatically deletes your previous photo.
              </p>
              <div className="flex items-center gap-4">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  disabled={uploadingAvatar}
                  className="text-xs text-gray-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700"
                />
                {uploadingAvatar && (
                  <span className="text-xs font-medium text-blue-600">Uploading...</span>
                )}
              </div>
            </div>

            <form
              onSubmit={handleChangePassword}
              className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3"
            >
              <h3 className="text-sm font-bold text-gray-900">Change Password</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (A-Z, a-z, 0-9, #@$*)"
                  className="bg-white border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold px-4 py-2 rounded-lg"
              >
                Update Password
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}