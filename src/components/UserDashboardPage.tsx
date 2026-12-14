import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  FolderHeart,
  Globe,
  Heart,
  LogIn,
  Play,
  Plus,
  Settings,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { AVATAR_PRESETS } from '../data/catalog.ts';
import { useApp } from '../context/AppContext.tsx';
import type { MediaLanguage, SubtitleLanguage, UILanguage, WatchlistStatus } from '../types/index.ts';
import { MediaImage } from './MediaImage.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export const UserDashboardPage: React.FC<{ initialTab?: string }> = ({ initialTab }) => {
  const {
    user,
    signInWithGoogle,
    theme,
    setTheme,
    uiLanguage,
    setUiLanguage,
    preferredAudio,
    setPreferredAudio,
    preferredSubtitle,
    setPreferredSubtitle,
    favoriteGenres,
    toggleFavoriteGenre,
    genres,
    profiles,
    activeProfile,
    switchProfile,
    createProfile,
    deleteProfile,
    animeCatalog,
    mangaCatalog,
    watchlist,
    toggleWatchlist,
    watchHistory,
    readingHistory,
    collections,
    createCollection,
    deleteCollection,
    navigate,
  } = useApp();

  const [tab, setTab] = useState<string>(initialTab || 'overview');
  const [wlFilter, setWlFilter] = useState<'all' | WatchlistStatus | 'favorites'>('all');
  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');

  // New Profile Form State
  const [profName, setProfName] = useState('');
  const [profAvatar, setProfAvatar] = useState('crimson');
  const [profKids, setProfKids] = useState(false);
  const [profUiLang, setProfUiLang] = useState<UILanguage>('en');
  const [profAudio, setProfAudio] = useState<MediaLanguage>('Hindi');

  const continueWatching = useMemo(() => {
    return Object.values(watchHistory)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((entry) => {
        const anime = animeCatalog.find((a) => a.id === entry.animeId);
        const ep = anime?.episodes.find((e) => e.id === entry.episodeId);
        return anime && ep ? { entry, anime, ep } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [watchHistory, animeCatalog]);

  const readingItems = useMemo(() => {
    return Object.values(readingHistory)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((entry) => {
        const manga = mangaCatalog.find((m) => m.id === entry.mangaId);
        return manga ? { entry, manga } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [readingHistory, mangaCatalog]);

  const watchlistItems = useMemo(() => {
    return Object.values(watchlist)
      .filter((w) => {
        if (wlFilter === 'favorites') return w.isFavorite;
        if (wlFilter !== 'all') return w.status === wlFilter;
        return true;
      })
      .map((entry) => {
        const anime = animeCatalog.find((a) => a.id === entry.itemId);
        return anime ? { entry, anime } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [watchlist, wlFilter, animeCatalog]);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    await createCollection(newColName, newColDesc);
    setNewColName('');
    setNewColDesc('');
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profName.trim()) return;
    await createProfile({
      name: profName.trim().slice(0, 40),
      avatarId: profAvatar,
      isKids: profKids,
      uiLanguage: profUiLang,
      preferredAudio: profAudio,
      preferredSubtitle: 'English',
    });
    setProfName('');
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-20 space-y-8">
      {/* Header & Cloud Sync Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900 dark:text-white">
            Personal Library — {activeProfile.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#9CA3AF]">
            {user
              ? `Synced with ${user.email} · Watchlists, collections, and reading progress save automatically.`
              : 'Viewing in local guest mode. Sign in with Google to sync your library across devices.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <PWAInstallButton compact />
          {!user && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Google</span>
            </button>
          )}
        </div>
      </div>

      {/* Dashboard Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 rail-scroll border-b border-slate-200 dark:border-white/10">
        {(
          [
            ['overview', 'Overview & History'],
            ['watchlist', `Watchlist (${Object.keys(watchlist).length})`],
            ['manga', `Manga Bookmarks (${readingItems.filter((r) => r.entry.bookmarked).length})`],
            ['collections', `Collections (${collections.length})`],
            ['profiles', `Profiles (${profiles.length})`],
            ['settings', 'Language Center & Settings'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2.5 rounded-t-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === id
                ? 'bg-[#8B5CF6] text-white'
                : 'text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-10">
          <section className="space-y-4">
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              Continue Watching & Recently Watched
            </h2>
            {continueWatching.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-8 text-center">
                <p className="text-sm text-slate-500 dark:text-[#9CA3AF]">
                  You haven’t watched any episodes yet. Start an episode and your timestamp will save here automatically.
                </p>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'anime' })}
                  className="mt-4 px-4 py-2 rounded-xl bg-[#8B5CF6] text-white text-xs font-semibold cursor-pointer"
                >
                  Browse Anime
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {continueWatching.map(({ entry, anime, ep }) => {
                  const pct = Math.min(100, Math.round((entry.progressSeconds / entry.durationSeconds) * 100));
                  return (
                    <button
                      key={entry.episodeId}
                      type="button"
                      onClick={() => navigate({ page: 'watch', animeId: anime.id, episodeId: ep.id })}
                      className="text-left rounded-2xl overflow-hidden bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
                    >
                      <div className="relative aspect-video">
                        <MediaImage src={ep.thumbnail} alt={anime.title} />
                        <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/40">
                          <div className="h-full bg-[#8B5CF6]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <div className="p-3.5">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {anime.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5 font-mono tabular-nums">
                          Ep {ep.number} · {pct}% watched
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              Recently Read Manga Chapters
            </h2>
            {readingItems.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-8 text-center">
                <p className="text-sm text-slate-500 dark:text-[#9CA3AF]">
                  Open any manga chapter to track your reading progress automatically.
                </p>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'manga' })}
                  className="mt-4 px-4 py-2 rounded-xl bg-[#06B6D4] text-[#090B12] text-xs font-semibold cursor-pointer"
                >
                  Open Manga Library
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {readingItems.map(({ entry, manga }) => (
                  <button
                    key={entry.mangaId}
                    type="button"
                    onClick={() =>
                      navigate({ page: 'read', mangaId: manga.id, chapterId: entry.chapterId })
                    }
                    className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#06B6D4]/50 text-left cursor-pointer"
                  >
                    <div className="w-14 h-20 rounded-xl overflow-hidden shrink-0">
                      <MediaImage src={manga.coverImage} alt={manga.title} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {manga.title}
                      </p>
                      <p className="text-xs font-mono text-[#0891B2] dark:text-[#06B6D4] mt-1">
                        Ch {entry.chapterNumber} · Pg {entry.currentPage}/{entry.totalPages}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB: WATCHLIST & FAVORITES */}
      {tab === 'watchlist' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['all', 'All Saved'],
                ['watching', 'Watching'],
                ['plan_to_watch', 'Plan to Watch'],
                ['completed', 'Completed'],
                ['on_hold', 'On Hold'],
                ['favorites', 'Favorites'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setWlFilter(k)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  wlFilter === k
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#9CA3AF]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {watchlistItems.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-10 text-center text-sm text-slate-500 dark:text-[#9CA3AF]">
              No titles in this watchlist filter yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {watchlistItems.map(({ entry, anime }) => (
                <div
                  key={anime.id}
                  className="flex items-center gap-4 p-3.5 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8"
                >
                  <div
                    onClick={() => navigate({ page: 'anime-detail', animeId: anime.id })}
                    className="w-16 h-22 rounded-xl overflow-hidden shrink-0 cursor-pointer"
                  >
                    <MediaImage src={anime.posterImage} alt={anime.title} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'anime-detail', animeId: anime.id })}
                        className="text-sm font-semibold text-slate-900 dark:text-white truncate hover:text-[#8B5CF6] cursor-pointer"
                      >
                        {anime.title}
                      </button>
                      {entry.isFavorite && <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500 shrink-0" />}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-[#9CA3AF] capitalize">
                      Status: {entry.status.replace('_', ' ')}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            page: 'watch',
                            animeId: anime.id,
                            episodeId: anime.episodes[0]?.id ?? `${anime.id}-ep-1`,
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#8B5CF6] cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        Watch
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleWatchlist(anime.id, 'anime', entry.status)}
                        className="text-xs text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: MANGA BOOKMARKS */}
      {tab === 'manga' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {readingItems.filter((r) => r.entry.bookmarked).length === 0 ? (
            <div className="col-span-full rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-10 text-center text-sm text-slate-500 dark:text-[#9CA3AF]">
              Bookmark any manga from the Manga Library to keep it pinned here.
            </div>
          ) : (
            readingItems
              .filter((r) => r.entry.bookmarked)
              .map(({ entry, manga }) => (
                <button
                  key={manga.id}
                  type="button"
                  onClick={() =>
                    navigate({ page: 'read', mangaId: manga.id, chapterId: entry.chapterId })
                  }
                  className="flex items-center gap-4 p-4 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#06B6D4]/50 text-left cursor-pointer"
                >
                  <div className="w-14 h-20 rounded-xl overflow-hidden shrink-0">
                    <MediaImage src={manga.coverImage} alt={manga.title} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {manga.title}
                    </p>
                    <p className="text-xs text-[#0891B2] dark:text-[#06B6D4] mt-1 font-mono">
                      <BookOpen className="w-3 h-3 inline mr-1" />
                      Ch {entry.chapterNumber} · Pg {entry.currentPage}/{entry.totalPages}
                    </p>
                  </div>
                  <Bookmark className="w-4 h-4 fill-[#06B6D4] text-[#06B6D4] ml-auto shrink-0" />
                </button>
              ))
          )}
        </div>
      )}

      {/* TAB: PERSONAL COLLECTIONS */}
      {tab === 'collections' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateCollection}
            className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-5 space-y-4"
          >
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FolderHeart className="w-5 h-5 text-[#8B5CF6]" />
              New Personal Collection
            </h2>
            <input
              type="text"
              required
              maxLength={60}
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="Collection title (e.g. Top Hindi Dubs)"
              className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <textarea
              rows={3}
              maxLength={240}
              value={newColDesc}
              onChange={(e) => setNewColDesc(e.target.value)}
              placeholder="Optional description..."
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
            >
              Create Collection
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            {collections.map((col) => (
              <div
                key={col.id}
                className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-display font-bold text-slate-900 dark:text-white">
                      {col.name}
                    </h3>
                    {col.description && (
                      <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5">
                        {col.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteCollection(col.id)}
                    aria-label={`Delete ${col.name}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {col.itemIds.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Empty collection — add titles from any Anime or Manga details page.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {col.itemIds.map((id) => {
                      const a = animeCatalog.find((x) => x.id === id);
                      const m = mangaCatalog.find((x) => x.id === id);
                      const title = a?.title ?? m?.title ?? id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            a
                              ? navigate({ page: 'anime-detail', animeId: a.id })
                              : m
                                ? navigate({ page: 'manga-detail', mangaId: m.id })
                                : null
                          }
                          className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/8 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-[#8B5CF6] hover:text-white transition-colors cursor-pointer"
                        >
                          {title}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: CUSTOM PROFILES */}
      {tab === 'profiles' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {profiles.map((p) => {
              const av = AVATAR_PRESETS.find((x) => x.id === p.avatarId) ?? AVATAR_PRESETS[0];
              const isCurrent = p.id === activeProfile.id;
              return (
                <div
                  key={p.id}
                  className={`p-5 rounded-2xl bg-white dark:bg-[#111522] border transition-colors ${
                    isCurrent
                      ? 'border-[#8B5CF6]'
                      : 'border-slate-200 dark:border-white/8'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-xl bg-gradient-to-br ${av.gradient} text-white font-display font-bold flex items-center justify-center`}
                    >
                      {av.initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-semibold text-slate-900 dark:text-white truncate">
                        {p.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">
                        UI: {p.uiLanguage === 'hi' ? 'Hindi' : 'English'} · Audio: {p.preferredAudio}
                        {p.isKids ? ' · Kids' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => switchProfile(p.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                        isCurrent
                          ? 'bg-[#8B5CF6]/15 text-[#7C3AED] dark:text-[#C4B5FD]'
                          : 'bg-[#8B5CF6] text-white hover:bg-[#7C3AED]'
                      }`}
                    >
                      {isCurrent ? 'Active Profile' : 'Switch Profile'}
                    </button>
                    {profiles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void deleteProfile(p.id)}
                        className="text-xs text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleCreateProfile}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-5 space-y-4"
          >
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#06B6D4]" />
              Add Custom Profile
            </h2>
            <input
              type="text"
              required
              maxLength={40}
              value={profName}
              onChange={(e) => setProfName(e.target.value)}
              placeholder="Profile name (e.g. Aarav, Family, Kids)"
              className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <div>
              <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mb-2">Select Avatar</p>
              <div className="grid grid-cols-6 gap-2">
                {AVATAR_PRESETS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setProfAvatar(av.id)}
                    className={`h-10 rounded-xl bg-gradient-to-br ${av.gradient} text-white text-xs font-bold flex items-center justify-center cursor-pointer ${
                      profAvatar === av.id ? 'ring-2 ring-offset-2 ring-[#8B5CF6] dark:ring-offset-[#111522]' : ''
                    }`}
                  >
                    {av.initials}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={profUiLang}
                onChange={(e) => setProfUiLang(e.target.value as UILanguage)}
                className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              >
                <option value="en">Interface: English</option>
                <option value="hi">Interface: हिन्दी</option>
              </select>
              <select
                value={profAudio}
                onChange={(e) => setProfAudio(e.target.value as MediaLanguage)}
                className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              >
                <option value="Hindi">Audio: Hindi</option>
                <option value="English">Audio: English</option>
                <option value="Japanese">Audio: Japanese</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-[#9CA3AF] cursor-pointer">
              <input
                type="checkbox"
                checked={profKids}
                onChange={(e) => setProfKids(e.target.checked)}
                className="accent-[#8B5CF6]"
              />
              <span>Kids-friendly profile mode (PG & family titles)</span>
            </label>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Save Profile</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB: LANGUAGE CENTER & SETTINGS */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-6 space-y-5">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#06B6D4]" />
              Language Center
            </h2>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-500 dark:text-[#9CA3AF]">
                Platform Interface Language
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['en', 'English'],
                    ['hi', 'हिन्दी (Hindi)'],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setUiLanguage(code)}
                    className={`py-2.5 px-4 rounded-xl text-sm font-medium border cursor-pointer ${
                      uiLanguage === code
                        ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-[#7C3AED] dark:text-white'
                        : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#9CA3AF]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-500 dark:text-[#9CA3AF]">
                Default Episode Audio Track
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['Hindi', 'English', 'Japanese'] as const).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setPreferredAudio(lang)}
                    className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      preferredAudio === lang
                        ? 'border-[#06B6D4] bg-[#06B6D4]/15 text-[#0891B2] dark:text-[#67E8F9]'
                        : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#9CA3AF]'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-500 dark:text-[#9CA3AF]">
                Default Subtitles
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['English', 'Hindi', 'Japanese', 'Off'] as SubtitleLanguage[]).map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setPreferredSubtitle(sub)}
                    className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      preferredSubtitle === sub
                        ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-[#7C3AED] dark:text-white'
                        : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#9CA3AF]'
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-6 space-y-5">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#8B5CF6]" />
              Theme & Smart Recommendation Tastes
            </h2>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-500 dark:text-[#9CA3AF]">
                Appearance Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`py-2.5 rounded-xl text-sm font-medium border cursor-pointer ${
                    theme === 'dark'
                      ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-white'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#9CA3AF]'
                  }`}
                >
                  Dark Cinema (#090B12)
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`py-2.5 rounded-xl text-sm font-medium border cursor-pointer ${
                    theme === 'light'
                      ? 'border-[#8B5CF6] bg-[#8B5CF6]/15 text-[#7C3AED]'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#9CA3AF]'
                  }`}
                >
                  Light Studio
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-500 dark:text-[#9CA3AF]">
                Favorite Genres (guides Smart Recommendations)
              </label>
              <div className="flex flex-wrap gap-2">
                {genres.map((g) => {
                  const active = favoriteGenres.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleFavoriteGenre(g)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#8B5CF6] text-white'
                          : 'bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-[#9CA3AF]'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      <span>{g}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
