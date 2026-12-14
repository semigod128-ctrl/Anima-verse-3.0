import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  Film,
  Globe,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Search,
  Shield,
  Sun,
  Trash2,
  Tv,
  User,
  Users,
  X,
} from 'lucide-react';
import { AVATAR_PRESETS } from '../data/catalog.ts';
import { useApp } from '../context/AppContext.tsx';
import { t } from '../i18n/translations.ts';
import type { AnimeItem, MangaItem } from '../types/index.ts';
import { MediaImage } from './MediaImage.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export const Navbar: React.FC = () => {
  const {
    route,
    navigate,
    user,
    isAdmin,
    signInWithGoogle,
    signOut,
    theme,
    toggleTheme,
    uiLanguage,
    setUiLanguage,
    preferredAudio,
    setPreferredAudio,
    activeProfile,
    animeCatalog,
    mangaCatalog,
    characters,
    genres,
    registerAnimeItem,
    registerMangaItem,
    searchHistory,
    addSearchHistory,
    clearSearchHistory,
    notifications,
    unreadNotificationCount,
    markAllNotificationsRead,
  } = useApp();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [remoteSearch, setRemoteSearch] = useState<{
    anime: AnimeItem[];
    movies: AnimeItem[];
    manga: MangaItem[];
  } | null>(null);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Debounced search query (220ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Global keyboard shortcut Ctrl/Cmd+K or /
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setSettingsOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  // Live AniList-backed API search when user types >= 2 characters
  useEffect(() => {
    if (!searchOpen || debouncedQuery.length < 2) {
      setRemoteSearch(null);
      setSearchingRemote(false);
      return;
    }
    let active = true;
    setSearchingRemote(true);
    fetch(`/api/search?q=${encodeURIComponent(debouncedQuery)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setRemoteSearch({
          anime: Array.isArray(data.anime) ? (data.anime as AnimeItem[]) : [],
          movies: Array.isArray(data.movies) ? (data.movies as AnimeItem[]) : [],
          manga: Array.isArray(data.manga) ? (data.manga as MangaItem[]) : [],
        });
      })
      .catch(() => {
        if (active) setRemoteSearch(null);
      })
      .finally(() => {
        if (active) setSearchingRemote(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery, searchOpen]);

  const searchResults = useMemo(() => {
    const q = debouncedQuery;
    if (!q) {
      return {
        anime: animeCatalog.filter((a) => a.contentType !== 'Movie').slice(0, 6),
        movies: animeCatalog.filter((a) => a.contentType === 'Movie' || a.contentType === 'OVA').slice(0, 4),
        manga: mangaCatalog.slice(0, 4),
        characters: characters.slice(0, 3),
        genres: genres.slice(0, 6),
      };
    }

    const mergeById = <T extends { id: string }>(local: T[], remote: T[] = []) => {
      const map = new Map<string, T>();
      for (const item of local) map.set(item.id, item);
      for (const item of remote) {
        if (!map.has(item.id)) map.set(item.id, item);
      }
      return Array.from(map.values());
    };

    const localAnime = animeCatalog.filter(
      (a) =>
        a.contentType !== 'Movie' &&
        (a.title.toLowerCase().includes(q) ||
          a.titleHi.toLowerCase().includes(q) ||
          a.nativeTitle.toLowerCase().includes(q) ||
          a.genres.some((g) => g.toLowerCase().includes(q)) ||
          a.studio.toLowerCase().includes(q))
    );
    const localMovies = animeCatalog.filter(
      (a) =>
        (a.contentType === 'Movie' || a.contentType === 'OVA') &&
        (a.title.toLowerCase().includes(q) ||
          a.titleHi.toLowerCase().includes(q) ||
          a.genres.some((g) => g.toLowerCase().includes(q)))
    );
    const localManga = mangaCatalog.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.titleHi.toLowerCase().includes(q) ||
        m.author.toLowerCase().includes(q) ||
        m.genres.some((g) => g.toLowerCase().includes(q))
    );

    return {
      anime: mergeById(localAnime, remoteSearch?.anime),
      movies: mergeById(localMovies, remoteSearch?.movies),
      manga: mergeById(localManga, remoteSearch?.manga),
      characters: characters.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.nativeName.toLowerCase().includes(q) ||
          c.mediaTitle.toLowerCase().includes(q)
      ),
      genres: genres.filter((g) => g.toLowerCase().includes(q)),
    };
  }, [debouncedQuery, animeCatalog, mangaCatalog, characters, genres, remoteSearch]);

  const totalSearchMatches =
    searchResults.anime.length +
    searchResults.movies.length +
    searchResults.manga.length +
    searchResults.characters.length +
    searchResults.genres.length;

  const avatar = AVATAR_PRESETS.find((a) => a.id === activeProfile.avatarId) ?? AVATAR_PRESETS[0];

  const navItems: Array<{ label: string; active: boolean; onClick: () => void }> = [
    {
      label: t(uiLanguage, 'navHome'),
      active: route.page === 'home',
      onClick: () => navigate({ page: 'home' }),
    },
    {
      label: t(uiLanguage, 'navAnime'),
      active: route.page === 'anime' && route.presetType !== 'Movie',
      onClick: () => navigate({ page: 'anime' }),
    },
    {
      label: t(uiLanguage, 'navMovies'),
      active: route.page === 'anime' && route.presetType === 'Movie',
      onClick: () => navigate({ page: 'anime', presetType: 'Movie' }),
    },
    {
      label: t(uiLanguage, 'navManga'),
      active: route.page === 'manga' || route.page === 'manga-detail' || route.page === 'read',
      onClick: () => navigate({ page: 'manga' }),
    },
    {
      label: t(uiLanguage, 'navSchedule'),
      active: route.page === 'schedule',
      onClick: () => navigate({ page: 'schedule' }),
    },
    {
      label: t(uiLanguage, 'navWatchTogether'),
      active: route.page === 'watch-together',
      onClick: () => navigate({ page: 'watch-together' }),
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-white/8 bg-white/85 dark:bg-[#090B12]/85 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#06B6D4] flex items-center justify-center text-white font-display font-bold text-base shadow-sm">
              N
            </span>
            <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white group-hover:text-[#8B5CF6] transition-colors">
              {t(uiLanguage, 'brand')}
            </span>
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Primary Navigation">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  item.active
                    ? 'text-[#7C3AED] dark:text-white'
                    : 'text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
                {item.active && (
                  <span className="absolute left-0 right-0 -bottom-[19px] h-[2px] bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4]" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Functional Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Global Search"
              className="flex items-center gap-2 h-10 px-3 rounded-lg text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/8 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span className="hidden xl:inline text-xs font-mono text-slate-400">Ctrl K</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/8 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications popover trigger */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setSettingsOpen(false);
                }}
                aria-label="Notifications"
                className="relative w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/8 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#8B5CF6] text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      Release Notifications
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-xs font-medium text-[#7C3AED] dark:text-[#A78BFA] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-sm text-slate-500 dark:text-[#9CA3AF]">
                        You are all caught up on licensed releases.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.animeId) navigate({ page: 'anime-detail', animeId: n.animeId });
                            else if (n.mangaId) navigate({ page: 'manga-detail', mangaId: n.mangaId });
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors cursor-pointer ${
                            !n.read ? 'bg-[#8B5CF6]/5 dark:bg-[#8B5CF6]/10' : ''
                          }`}
                        >
                          <p className="text-sm font-medium text-slate-900 dark:text-white">
                            {uiLanguage === 'hi' ? n.titleHi : n.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-[#9CA3AF] leading-relaxed">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Language & Profile / Account Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setSettingsOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 h-10 px-2.5 sm:px-3.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user ? (
                  <>
                    <span
                      className={`w-6 h-6 rounded-md bg-gradient-to-br ${avatar.gradient} text-[11px] font-bold flex items-center justify-center`}
                    >
                      {avatar.initials}
                    </span>
                    <span className="hidden sm:inline max-w-[110px] truncate">
                      {activeProfile.name}
                    </span>
                  </>
                ) : (
                  <>
                    <User className="w-4 h-4" />
                    <span className="hidden sm:inline">{t(uiLanguage, 'signIn')}</span>
                  </>
                )}
              </button>

              {settingsOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/10 shadow-2xl p-4 z-50 space-y-4">
                  {/* Account Header */}
                  <div className="pb-3 border-b border-slate-200 dark:border-white/10">
                    {user ? (
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-lg bg-gradient-to-br ${avatar.gradient} text-white font-display font-bold flex items-center justify-center shrink-0`}
                        >
                          {avatar.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {user.displayName || activeProfile.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-[#9CA3AF] truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <p className="text-xs text-slate-600 dark:text-[#9CA3AF]">
                          Sign in with Google to sync watchlists, profiles, and manga progress across devices.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsOpen(false);
                            void signInWithGoogle();
                          }}
                          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-medium transition-colors cursor-pointer"
                        >
                          <LogIn className="w-4 h-4" />
                          <span>Continue with Google</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Quick Language Center */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-[#9CA3AF]">
                      <span className="flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5" />
                        {t(uiLanguage, 'uiLanguage')}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-white/5">
                      <button
                        type="button"
                        onClick={() => setUiLanguage('en')}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          uiLanguage === 'en'
                            ? 'bg-white dark:bg-[#8B5CF6] text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-[#9CA3AF]'
                        }`}
                      >
                        English
                      </button>
                      <button
                        type="button"
                        onClick={() => setUiLanguage('hi')}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          uiLanguage === 'hi'
                            ? 'bg-white dark:bg-[#8B5CF6] text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-[#9CA3AF]'
                        }`}
                      >
                        हिन्दी (Hindi)
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-[#9CA3AF]">
                      {t(uiLanguage, 'audioPreference')}
                    </span>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-white/5">
                      {(['Hindi', 'English', 'Japanese'] as const).map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setPreferredAudio(lang)}
                          className={`py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                            preferredAudio === lang
                              ? 'bg-white dark:bg-[#06B6D4] text-slate-900 dark:text-[#090B12] shadow-sm'
                              : 'text-slate-600 dark:text-[#9CA3AF]'
                          }`}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick Links */}
                  <div className="pt-2 border-t border-slate-200 dark:border-white/10 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        navigate({ page: 'dashboard' });
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8 transition-colors cursor-pointer"
                    >
                      <User className="w-4 h-4 text-[#8B5CF6]" />
                      <span>{t(uiLanguage, 'navDashboard')} & Profiles</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          navigate({ page: 'admin' });
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8 transition-colors cursor-pointer"
                      >
                        <Shield className="w-4 h-4 text-[#06B6D4]" />
                        <span>{t(uiLanguage, 'navAdmin')} Panel</span>
                      </button>
                    )}

                    <div className="pt-1">
                      <PWAInstallButton compact />
                    </div>

                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          void signOut();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{t(uiLanguage, 'signOut')}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Open menu"
              className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#090B12] px-4 py-4 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  item.onClick();
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  item.active
                    ? 'bg-[#8B5CF6]/15 text-[#7C3AED] dark:text-white'
                    : 'text-slate-700 dark:text-[#9CA3AF]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                navigate({ page: 'dashboard' });
                setMobileMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-[#9CA3AF]"
            >
              {t(uiLanguage, 'navDashboard')}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  navigate({ page: 'admin' });
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#06B6D4]"
              >
                {t(uiLanguage, 'navAdmin')} Panel
              </button>
            )}
          </div>
        )}
      </header>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200 dark:border-white/10">
              <Search className="w-5 h-5 text-[#8B5CF6] shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchInput.trim()) {
                    addSearchHistory(searchInput);
                  }
                }}
                placeholder={t(uiLanguage, 'searchPlaceholder')}
                className="w-full bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none text-base"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-5 space-y-6">
              {/* Recent Search History */}
              {!debouncedQuery && searchHistory.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-medium text-slate-500 dark:text-[#9CA3AF]">
                      Recent Searches
                    </span>
                    <button
                      type="button"
                      onClick={clearSearchHistory}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {searchHistory.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setSearchInput(term)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/8 text-slate-700 dark:text-slate-200 hover:bg-[#8B5CF6]/20 transition-colors cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {debouncedQuery && totalSearchMatches === 0 && !searchingRemote ? (
                <div className="py-12 text-center">
                  <p className="text-base font-medium text-slate-900 dark:text-white">
                    No matches for “{searchInput}”
                  </p>
                  <p className="mt-1.5 text-sm text-slate-500 dark:text-[#9CA3AF]">
                    Try searching for One Piece, Solo Leveling, Jujutsu Kaisen, Frieren, Demon Slayer, or Berserk.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {searchingRemote && (
                    <p className="text-xs font-mono text-[#06B6D4]">
                      Searching live anime & manga directory…
                    </p>
                  )}
                  {/* Anime & Movies */}
                  {(searchResults.anime.length > 0 || searchResults.movies.length > 0) && (
                    <div>
                      <h4 className="text-xs font-semibold text-slate-500 dark:text-[#9CA3AF] mb-3 flex items-center gap-2">
                        <Tv className="w-3.5 h-3.5 text-[#8B5CF6]" />
                        Anime & Movies
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[...searchResults.anime, ...searchResults.movies].slice(0, 8).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              registerAnimeItem(item);
                              addSearchHistory(item.title);
                              setSearchOpen(false);
                              navigate({ page: 'anime-detail', animeId: item.id });
                            }}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-left transition-colors cursor-pointer"
                          >
                            <div className="w-12 h-16 rounded-lg overflow-hidden shrink-0">
                              <MediaImage src={item.posterImage} alt={item.title} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {uiLanguage === 'hi' ? item.titleHi : item.title}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5 truncate">
                                {item.releaseYear} · {item.contentType} · {item.availableAudio.join(', ')}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Manga */}
                  {searchResults.manga.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-slate-500 dark:text-[#9CA3AF] mb-3 flex items-center gap-2">
                        <BookOpen className="w-3.5 h-3.5 text-[#06B6D4]" />
                        Manga
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {searchResults.manga.slice(0, 6).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              registerMangaItem(m);
                              addSearchHistory(m.title);
                              setSearchOpen(false);
                              navigate({ page: 'manga-detail', mangaId: m.id });
                            }}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-left transition-colors cursor-pointer"
                          >
                            <div className="w-12 h-16 rounded-lg overflow-hidden shrink-0">
                              <MediaImage src={m.coverImage} alt={m.title} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {uiLanguage === 'hi' ? m.titleHi : m.title}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5 truncate">
                                {m.author} · {m.chapters.length} Chapters
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Characters */}
                  {searchResults.characters.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-slate-500 dark:text-[#9CA3AF] mb-3 flex items-center gap-2">
                        <Users className="w-3.5 h-3.5 text-[#8B5CF6]" />
                        Characters
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {searchResults.characters.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              addSearchHistory(c.name);
                              setSearchOpen(false);
                              if (c.mediaType === 'anime') {
                                navigate({ page: 'anime-detail', animeId: c.mediaId });
                              } else {
                                navigate({ page: 'manga-detail', mangaId: c.mediaId });
                              }
                            }}
                            className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-left transition-colors cursor-pointer"
                          >
                            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {c.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5 truncate">
                              {c.role} · {c.mediaTitle}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Genres */}
                  {searchResults.genres.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-slate-500 dark:text-[#9CA3AF] mb-2.5 flex items-center gap-2">
                        <Film className="w-3.5 h-3.5 text-[#06B6D4]" />
                        Browse by Genre
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {searchResults.genres.map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              navigate({ page: 'anime', presetGenre: g });
                            }}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/8 text-slate-700 dark:text-slate-200 hover:bg-[#8B5CF6] hover:text-white transition-colors cursor-pointer"
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
