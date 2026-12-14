import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  GENRES,
  INITIAL_NOTIFICATIONS,
  SAMPLE_ANIME_CATALOG,
  SAMPLE_CHARACTERS,
  SAMPLE_MANGA_CATALOG,
  SAMPLE_MEDIA_PROVIDERS,
  WEEKLY_SCHEDULE,
} from '../data/catalog.ts';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase.ts';
import type {
  AnimeItem,
  CharacterItem,
  MangaItem,
  MediaLanguage,
  MediaProvider,
  PersonalCollection,
  PlatformNotification,
  ReadingHistoryEntry,
  RouteView,
  ScheduleSlot,
  SubtitleLanguage,
  UILanguage,
  UserProfile,
  WatchHistoryEntry,
  WatchlistEntry,
  WatchlistStatus,
} from '../types/index.ts';

const GUEST_STORAGE_KEY = 'nexoma_anime_guest_v2';

interface GuestPersistedState {
  theme: 'dark' | 'light';
  uiLanguage: UILanguage;
  preferredAudio: MediaLanguage;
  preferredSubtitle: SubtitleLanguage;
  avatarId: string;
  favoriteGenres: string[];
  profiles: UserProfile[];
  activeProfileId: string;
  watchlist: Record<string, WatchlistEntry>;
  watchHistory: Record<string, WatchHistoryEntry>;
  readingHistory: Record<string, ReadingHistoryEntry>;
  collections: PersonalCollection[];
  searchHistory: string[];
  scheduleReminders: string[];
}

const DEFAULT_PROFILE: UserProfile = {
  id: 'main',
  name: 'Main Profile',
  avatarId: 'aurora',
  isKids: false,
  uiLanguage: 'en',
  preferredAudio: 'Hindi',
  preferredSubtitle: 'English',
};

const DEFAULT_GUEST_STATE: GuestPersistedState = {
  theme: 'dark',
  uiLanguage: 'en',
  preferredAudio: 'Hindi',
  preferredSubtitle: 'English',
  avatarId: 'aurora',
  favoriteGenres: ['Action', 'Sci-Fi', 'Fantasy'],
  profiles: [
    DEFAULT_PROFILE,
    {
      id: 'hindi-dubs',
      name: 'Hindi Dub Club',
      avatarId: 'kyoto',
      isKids: false,
      uiLanguage: 'hi',
      preferredAudio: 'Hindi',
      preferredSubtitle: 'Hindi',
    },
  ],
  activeProfileId: 'main',
  watchlist: {},
  watchHistory: {},
  readingHistory: {},
  collections: [
    {
      id: 'col-weekend',
      name: 'Weekend Marathons',
      description: 'Top Hindi & English anime and manga saved for Friday night.',
      itemIds: ['anilist-151807', 'anilist-113415', 'anilist-manga-30013'],
      updatedAt: Date.now(),
    },
  ],
  searchHistory: ['Solo Leveling', 'One Piece', 'Jujutsu Kaisen'],
  scheduleReminders: ['anilist-151807', 'anilist-21'],
};

function loadGuestState(): GuestPersistedState {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return DEFAULT_GUEST_STATE;
    const parsed = JSON.parse(raw) as Partial<GuestPersistedState>;
    return {
      ...DEFAULT_GUEST_STATE,
      ...parsed,
      profiles: parsed.profiles && parsed.profiles.length > 0 ? parsed.profiles : DEFAULT_GUEST_STATE.profiles,
      collections: parsed.collections ?? DEFAULT_GUEST_STATE.collections,
    };
  } catch {
    return DEFAULT_GUEST_STATE;
  }
}

interface AppContextValue {
  route: RouteView;
  navigate: (next: RouteView) => void;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  uiLanguage: UILanguage;
  setUiLanguage: (lang: UILanguage) => void;
  preferredAudio: MediaLanguage;
  setPreferredAudio: (lang: MediaLanguage) => void;
  preferredSubtitle: SubtitleLanguage;
  setPreferredSubtitle: (lang: SubtitleLanguage) => void;
  avatarId: string;
  setAvatarId: (id: string) => void;
  favoriteGenres: string[];
  toggleFavoriteGenre: (genre: string) => void;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  switchProfile: (profileId: string) => void;
  createProfile: (profile: Omit<UserProfile, 'id'>) => Promise<void>;
  deleteProfile: (profileId: string) => Promise<void>;
  animeCatalog: AnimeItem[];
  mangaCatalog: MangaItem[];
  genres: string[];
  characters: CharacterItem[];
  schedule: ScheduleSlot[];
  providers: MediaProvider[];
  registerAnimeItem: (item: AnimeItem) => void;
  registerMangaItem: (item: MangaItem) => void;
  ensureAnimeLoaded: (animeId: string) => Promise<AnimeItem | null>;
  ensureMangaLoaded: (mangaId: string) => Promise<MangaItem | null>;
  watchlist: Record<string, WatchlistEntry>;
  toggleWatchlist: (itemId: string, mediaType: 'anime' | 'manga', status?: WatchlistStatus) => Promise<void>;
  toggleFavorite: (itemId: string, mediaType: 'anime' | 'manga') => Promise<void>;
  watchHistory: Record<string, WatchHistoryEntry>;
  saveWatchProgress: (episodeId: string, animeId: string, progressSeconds: number, durationSeconds: number) => Promise<void>;
  readingHistory: Record<string, ReadingHistoryEntry>;
  saveReadingProgress: (entry: Omit<ReadingHistoryEntry, 'updatedAt'>) => Promise<void>;
  toggleMangaBookmark: (mangaId: string) => Promise<void>;
  collections: PersonalCollection[];
  createCollection: (name: string, description: string) => Promise<void>;
  toggleItemInCollection: (collectionId: string, itemId: string) => Promise<void>;
  deleteCollection: (collectionId: string) => Promise<void>;
  searchHistory: string[];
  addSearchHistory: (term: string) => void;
  clearSearchHistory: () => void;
  scheduleReminders: string[];
  toggleScheduleReminder: (animeId: string) => void;
  notifications: PlatformNotification[];
  unreadNotificationCount: number;
  markAllNotificationsRead: () => void;
  // Admin mutations
  adminUpsertAnime: (item: AnimeItem) => Promise<void>;
  adminToggleAnimeFeatured: (animeId: string) => Promise<void>;
  adminUpsertManga: (item: MangaItem) => Promise<void>;
  adminUpsertProvider: (provider: MediaProvider) => Promise<void>;
  adminAddGenre: (genre: string) => void;
  adminBroadcastNotification: (payload: {
    title: string;
    titleHi: string;
    message: string;
    animeId?: string;
    kind: 'episode' | 'chapter' | 'watch_together';
  }) => Promise<void>;
  toast: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [guest, setGuest] = useState<GuestPersistedState>(() => loadGuestState());
  const [route, setRoute] = useState<RouteView>({ page: 'home' });
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [animeCatalog, setAnimeCatalog] = useState<AnimeItem[]>(SAMPLE_ANIME_CATALOG);
  const [mangaCatalog, setMangaCatalog] = useState<MangaItem[]>(SAMPLE_MANGA_CATALOG);
  const [genres, setGenres] = useState<string[]>(GENRES);
  const [characters, setCharacters] = useState<CharacterItem[]>(SAMPLE_CHARACTERS);
  const [schedule, setSchedule] = useState<ScheduleSlot[]>(WEEKLY_SCHEDULE);
  const [providers, setProviders] = useState<MediaProvider[]>(SAMPLE_MEDIA_PROVIDERS);
  const [notifications, setNotifications] = useState<PlatformNotification[]>(INITIAL_NOTIFICATIONS);
  const [toast, setToast] = useState<string | null>(null);

  const registerAnimeItem = useCallback((item: AnimeItem) => {
    setAnimeCatalog((prev) => {
      if (prev.some((a) => a.id === item.id)) return prev;
      return [...prev, item];
    });
  }, []);

  const registerMangaItem = useCallback((item: MangaItem) => {
    setMangaCatalog((prev) => {
      if (prev.some((m) => m.id === item.id)) return prev;
      return [...prev, item];
    });
  }, []);

  const ensureAnimeLoaded = useCallback(
    async (animeId: string): Promise<AnimeItem | null> => {
      const existing = animeCatalog.find((a) => a.id === animeId);
      if (existing) return existing;
      try {
        const res = await fetch(`/api/anime/${encodeURIComponent(animeId)}`);
        if (!res.ok) return null;
        const data = (await res.json()) as { anime?: AnimeItem };
        if (data.anime) {
          registerAnimeItem(data.anime);
          return data.anime;
        }
      } catch {
        // ignore network failures cleanly
      }
      return null;
    },
    [animeCatalog, registerAnimeItem]
  );

  const ensureMangaLoaded = useCallback(
    async (mangaId: string): Promise<MangaItem | null> => {
      const existing = mangaCatalog.find((m) => m.id === mangaId);
      if (existing) return existing;
      try {
        const res = await fetch(`/api/manga/${encodeURIComponent(mangaId)}`);
        if (!res.ok) return null;
        const data = (await res.json()) as { manga?: MangaItem };
        if (data.manga) {
          registerMangaItem(data.manga);
          return data.manga;
        }
      } catch {
        // ignore network failures cleanly
      }
      return null;
    },
    [mangaCatalog, registerMangaItem]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist guest/local state automatically
  useEffect(() => {
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(guest));
    } catch {
      // ignore storage quota issues
    }
  }, [guest]);

  // Sync Tailwind v4 dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (guest.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [guest.theme]);

  // Navigation with scroll reset
  const navigate = useCallback((next: RouteView) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Hydrate full live AniList catalog, manga, characters, schedule & notifications from backend API
  useEffect(() => {
    let active = true;
    fetch('/api/catalog')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.anime) && data.anime.length > 0) {
          setAnimeCatalog(data.anime as AnimeItem[]);
        }
        if (Array.isArray(data.manga) && data.manga.length > 0) {
          setMangaCatalog(data.manga as MangaItem[]);
        }
        if (Array.isArray(data.genres) && data.genres.length > 0) {
          setGenres(data.genres as string[]);
        }
        if (Array.isArray(data.characters) && data.characters.length > 0) {
          setCharacters(data.characters as CharacterItem[]);
        }
        if (Array.isArray(data.schedule) && data.schedule.length > 0) {
          setSchedule(data.schedule as ScheduleSlot[]);
        }
        if (Array.isArray(data.notifications) && data.notifications.length > 0) {
          setNotifications((prev) => {
            const seen = new Set(prev.map((n) => n.id));
            const merged = [...prev];
            for (const n of data.notifications as PlatformNotification[]) {
              if (!seen.has(n.id)) merged.push(n);
            }
            return merged.sort((a, b) => b.createdAt - a.createdAt).slice(0, 25);
          });
        }
      })
      .catch(() => {
        // Fallback smoothly to bundled real anime catalog
      });
    return () => {
      active = false;
    };
  }, []);

  // Real-time WebSocket subscription for live licensed episode notifications
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      try {
        ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
        ws.onmessage = (evt) => {
          try {
            const payload = JSON.parse(String(evt.data)) as {
              type?: string;
              notification?: PlatformNotification;
            };
            if (payload.type === 'notification:live' && payload.notification) {
              const incoming = payload.notification;
              setNotifications((prev) => {
                if (prev.some((n) => n.id === incoming.id)) return prev;
                return [incoming, ...prev].slice(0, 30);
              });
              showToast(`${incoming.title}: ${incoming.message}`);
            }
          } catch {
            // ignore non-JSON frames
          }
        };
        ws.onclose = () => {
          if (!closed) {
            reconnectTimer = window.setTimeout(connect, 5000);
          }
        };
      } catch {
        // ignore ws creation errors
      }
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [showToast]);

  // Firebase Auth listener + Firestore user state hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      const bootstrapped =
        fbUser.emailVerified && fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
      let adminFlag = bootstrapped;

      if (!adminFlag) {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
          adminFlag = adminSnap.exists();
        } catch {
          adminFlag = false;
        }
      }
      setIsAdmin(adminFlag);

      // Hydrate user profile & subcollections from Firestore
      try {
        const userRef = doc(db, 'users', fbUser.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            userId: fbUser.uid,
            displayName: (fbUser.displayName || 'Nexoma Viewer').slice(0, 80),
            email: (fbUser.email || '').slice(0, 160),
            avatarId: guest.avatarId,
            uiLanguage: guest.uiLanguage,
            preferredAudio: guest.preferredAudio,
            preferredSubtitle: guest.preferredSubtitle,
            theme: guest.theme,
            activeProfileId: guest.activeProfileId,
            favoriteGenres: guest.favoriteGenres.slice(0, 10),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = userSnap.data();
          setGuest((prev) => ({
            ...prev,
            uiLanguage: data.uiLanguage === 'hi' ? 'hi' : 'en',
            preferredAudio:
              data.preferredAudio === 'English' || data.preferredAudio === 'Japanese'
                ? data.preferredAudio
                : 'Hindi',
            preferredSubtitle: data.preferredSubtitle || prev.preferredSubtitle,
            theme: data.theme === 'light' ? 'light' : 'dark',
            avatarId: data.avatarId || prev.avatarId,
            favoriteGenres: Array.isArray(data.favoriteGenres) ? data.favoriteGenres : prev.favoriteGenres,
          }));
        }

        // Load user subcollections in parallel with bounded limit(50)
        const [wlSnap, whSnap, rhSnap, colSnap, profSnap, overridesSnap] = await Promise.all([
          getDocs(query(collection(db, 'users', fbUser.uid, 'watchlist'), limit(50))),
          getDocs(query(collection(db, 'users', fbUser.uid, 'watchHistory'), limit(50))),
          getDocs(query(collection(db, 'users', fbUser.uid, 'readingHistory'), limit(50))),
          getDocs(query(collection(db, 'users', fbUser.uid, 'collections'), limit(30))),
          getDocs(query(collection(db, 'users', fbUser.uid, 'profiles'), limit(10))),
          getDocs(
            query(
              collection(db, 'catalog_overrides'),
              where('approvalStatus', '==', 'approved'),
              limit(30)
            )
          ).catch(() => null),
        ]);

        const wlMap: Record<string, WatchlistEntry> = {};
        wlSnap.forEach((d) => {
          const data = d.data();
          wlMap[d.id] = {
            itemId: data.itemId,
            mediaType: data.mediaType,
            status: data.status,
            isFavorite: Boolean(data.isFavorite),
            updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
          };
        });

        const whMap: Record<string, WatchHistoryEntry> = {};
        whSnap.forEach((d) => {
          const data = d.data();
          whMap[d.id] = {
            episodeId: data.episodeId,
            animeId: data.animeId,
            progressSeconds: Number(data.progressSeconds) || 0,
            durationSeconds: Number(data.durationSeconds) || 1440,
            completed: Boolean(data.completed),
            updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
          };
        });

        const rhMap: Record<string, ReadingHistoryEntry> = {};
        rhSnap.forEach((d) => {
          const data = d.data();
          rhMap[d.id] = {
            mangaId: data.mangaId,
            chapterId: data.chapterId,
            chapterNumber: Number(data.chapterNumber) || 1,
            currentPage: Number(data.currentPage) || 1,
            totalPages: Number(data.totalPages) || 3,
            bookmarked: Boolean(data.bookmarked),
            updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
          };
        });

        const loadedCollections: PersonalCollection[] = [];
        colSnap.forEach((d) => {
          const data = d.data();
          loadedCollections.push({
            id: d.id,
            name: data.name,
            description: data.description || '',
            itemIds: Array.isArray(data.itemIds) ? data.itemIds : [],
            updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
          });
        });

        const loadedProfiles: UserProfile[] = [];
        profSnap.forEach((d) => {
          const data = d.data();
          loadedProfiles.push({
            id: d.id,
            name: data.name,
            avatarId: data.avatarId || 'aurora',
            isKids: Boolean(data.isKids),
            uiLanguage: data.uiLanguage === 'hi' ? 'hi' : 'en',
            preferredAudio: data.preferredAudio || 'Hindi',
            preferredSubtitle: data.preferredSubtitle || 'English',
          });
        });

        setGuest((prev) => ({
          ...prev,
          watchlist: Object.keys(wlMap).length > 0 ? { ...prev.watchlist, ...wlMap } : prev.watchlist,
          watchHistory: Object.keys(whMap).length > 0 ? { ...prev.watchHistory, ...whMap } : prev.watchHistory,
          readingHistory: Object.keys(rhMap).length > 0 ? { ...prev.readingHistory, ...rhMap } : prev.readingHistory,
          collections: loadedCollections.length > 0 ? loadedCollections : prev.collections,
          profiles: loadedProfiles.length > 0 ? loadedProfiles : prev.profiles,
        }));

        if (overridesSnap && !overridesSnap.empty) {
          overridesSnap.forEach((docSnap) => {
            const ov = docSnap.data();
            if (ov.mediaType === 'anime') {
              setAnimeCatalog((prev) =>
                prev.map((a) =>
                  a.id === ov.id
                    ? {
                        ...a,
                        title: ov.title || a.title,
                        titleHi: ov.titleHi || a.titleHi,
                        isFeatured: Boolean(ov.isFeatured),
                        approvalStatus: ov.approvalStatus || a.approvalStatus,
                      }
                    : a
                )
              );
            }
          });
        }
      } catch (err) {
        console.error('Failed to sync Firestore profile:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncUserAccountField = useCallback(
    async (patch: Record<string, unknown>) => {
      if (!user) return;
      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google. Your library is now synced.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      setAuthError(msg);
      showToast('Sign-in was cancelled or blocked by popup settings.');
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    await fbSignOut(auth);
    showToast('Signed out of Nexoma Anime.');
  }, [showToast]);

  const setTheme = useCallback(
    (theme: 'dark' | 'light') => {
      setGuest((prev) => ({ ...prev, theme }));
      if (user) void syncUserAccountField({ theme }).catch(() => {});
    },
    [user, syncUserAccountField]
  );

  const toggleTheme = useCallback(() => {
    setTheme(guest.theme === 'dark' ? 'light' : 'dark');
  }, [guest.theme, setTheme]);

  const setUiLanguage = useCallback(
    (uiLanguage: UILanguage) => {
      setGuest((prev) => ({ ...prev, uiLanguage }));
      if (user) void syncUserAccountField({ uiLanguage }).catch(() => {});
      showToast(uiLanguage === 'hi' ? 'भाषा हिंदी में बदल दी गई है' : 'Interface language set to English');
    },
    [user, syncUserAccountField, showToast]
  );

  const setPreferredAudio = useCallback(
    (preferredAudio: MediaLanguage) => {
      setGuest((prev) => ({ ...prev, preferredAudio }));
      if (user) void syncUserAccountField({ preferredAudio }).catch(() => {});
    },
    [user, syncUserAccountField]
  );

  const setPreferredSubtitle = useCallback(
    (preferredSubtitle: SubtitleLanguage) => {
      setGuest((prev) => ({ ...prev, preferredSubtitle }));
      if (user) void syncUserAccountField({ preferredSubtitle }).catch(() => {});
    },
    [user, syncUserAccountField]
  );

  const setAvatarId = useCallback(
    (avatarId: string) => {
      setGuest((prev) => ({ ...prev, avatarId }));
      if (user) void syncUserAccountField({ avatarId }).catch(() => {});
    },
    [user, syncUserAccountField]
  );

  const toggleFavoriteGenre = useCallback(
    (genre: string) => {
      setGuest((prev) => {
        const exists = prev.favoriteGenres.includes(genre);
        const next = exists
          ? prev.favoriteGenres.filter((g) => g !== genre)
          : [...prev.favoriteGenres, genre].slice(0, 10);
        if (user) void syncUserAccountField({ favoriteGenres: next }).catch(() => {});
        return { ...prev, favoriteGenres: next };
      });
    },
    [user, syncUserAccountField]
  );

  const activeProfile = useMemo(
    () => guest.profiles.find((p) => p.id === guest.activeProfileId) ?? guest.profiles[0] ?? DEFAULT_PROFILE,
    [guest.profiles, guest.activeProfileId]
  );

  const switchProfile = useCallback(
    (profileId: string) => {
      const target = guest.profiles.find((p) => p.id === profileId);
      if (!target) return;
      setGuest((prev) => ({
        ...prev,
        activeProfileId: target.id,
        uiLanguage: target.uiLanguage,
        preferredAudio: target.preferredAudio,
        preferredSubtitle: target.preferredSubtitle,
        avatarId: target.avatarId,
      }));
      if (user) {
        void syncUserAccountField({
          activeProfileId: target.id,
          uiLanguage: target.uiLanguage,
          preferredAudio: target.preferredAudio,
          preferredSubtitle: target.preferredSubtitle,
          avatarId: target.avatarId,
        }).catch(() => {});
      }
      showToast(`Switched profile to ${target.name}`);
    },
    [guest.profiles, user, syncUserAccountField, showToast]
  );

  const createProfile = useCallback(
    async (profile: Omit<UserProfile, 'id'>) => {
      const id = `prof_${Date.now()}`;
      const newProfile: UserProfile = { ...profile, id };
      setGuest((prev) => ({
        ...prev,
        profiles: [...prev.profiles, newProfile],
      }));
      if (user) {
        const path = `users/${user.uid}/profiles/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'profiles', id), {
            ...newProfile,
            userId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }
      showToast(`Profile "${profile.name}" created.`);
    },
    [user, showToast]
  );

  const deleteProfile = useCallback(
    async (profileId: string) => {
      if (guest.profiles.length <= 1) return;
      setGuest((prev) => {
        const remaining = prev.profiles.filter((p) => p.id !== profileId);
        return {
          ...prev,
          profiles: remaining,
          activeProfileId: prev.activeProfileId === profileId ? remaining[0].id : prev.activeProfileId,
        };
      });
      if (user) {
        const path = `users/${user.uid}/profiles/${profileId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'profiles', profileId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      }
    },
    [guest.profiles.length, user]
  );

  const toggleWatchlist = useCallback(
    async (itemId: string, mediaType: 'anime' | 'manga', status: WatchlistStatus = 'plan_to_watch') => {
      const existing = guest.watchlist[itemId];
      if (existing && !status) {
        setGuest((prev) => {
          const next = { ...prev.watchlist };
          delete next[itemId];
          return { ...prev, watchlist: next };
        });
        return;
      }

      if (existing && existing.status === status) {
        setGuest((prev) => {
          const next = { ...prev.watchlist };
          delete next[itemId];
          return { ...prev, watchlist: next };
        });
        if (user) {
          const path = `users/${user.uid}/watchlist/${itemId}`;
          try {
            await deleteDoc(doc(db, 'users', user.uid, 'watchlist', itemId));
          } catch (error) {
            handleFirestoreError(error, OperationType.DELETE, path);
          }
        }
        showToast('Removed from Watchlist');
        return;
      }

      const nextEntry: WatchlistEntry = {
        itemId,
        mediaType,
        status,
        isFavorite: existing?.isFavorite ?? false,
        updatedAt: Date.now(),
      };
      setGuest((prev) => ({
        ...prev,
        watchlist: { ...prev.watchlist, [itemId]: nextEntry },
      }));

      if (user) {
        const ref = doc(db, 'users', user.uid, 'watchlist', itemId);
        const path = `users/${user.uid}/watchlist/${itemId}`;
        try {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              status: nextEntry.status,
              isFavorite: nextEntry.isFavorite,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              itemId,
              userId: user.uid,
              mediaType,
              status: nextEntry.status,
              isFavorite: nextEntry.isFavorite,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
      showToast('Saved to Watchlist');
    },
    [guest.watchlist, user, showToast]
  );

  const toggleFavorite = useCallback(
    async (itemId: string, mediaType: 'anime' | 'manga') => {
      const existing = guest.watchlist[itemId];
      const nextFav = !(existing?.isFavorite ?? false);
      const nextEntry: WatchlistEntry = {
        itemId,
        mediaType,
        status: existing?.status ?? 'watching',
        isFavorite: nextFav,
        updatedAt: Date.now(),
      };
      setGuest((prev) => ({
        ...prev,
        watchlist: { ...prev.watchlist, [itemId]: nextEntry },
      }));
      if (user) {
        const ref = doc(db, 'users', user.uid, 'watchlist', itemId);
        const path = `users/${user.uid}/watchlist/${itemId}`;
        try {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              status: nextEntry.status,
              isFavorite: nextEntry.isFavorite,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              itemId,
              userId: user.uid,
              mediaType,
              status: nextEntry.status,
              isFavorite: nextEntry.isFavorite,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
      showToast(nextFav ? 'Added to Favorites' : 'Removed from Favorites');
    },
    [guest.watchlist, user, showToast]
  );

  const saveWatchProgress = useCallback(
    async (episodeId: string, animeId: string, progressSeconds: number, durationSeconds: number) => {
      const completed = durationSeconds > 0 && progressSeconds / durationSeconds >= 0.9;
      const entry: WatchHistoryEntry = {
        episodeId,
        animeId,
        progressSeconds: Math.round(progressSeconds),
        durationSeconds: Math.max(1, Math.round(durationSeconds)),
        completed,
        updatedAt: Date.now(),
      };
      setGuest((prev) => ({
        ...prev,
        watchHistory: { ...prev.watchHistory, [episodeId]: entry },
      }));
      if (user) {
        const ref = doc(db, 'users', user.uid, 'watchHistory', episodeId);
        const path = `users/${user.uid}/watchHistory/${episodeId}`;
        try {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              progressSeconds: entry.progressSeconds,
              durationSeconds: entry.durationSeconds,
              completed: entry.completed,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              episodeId,
              animeId,
              userId: user.uid,
              progressSeconds: entry.progressSeconds,
              durationSeconds: entry.durationSeconds,
              completed: entry.completed,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
    },
    [user]
  );

  const saveReadingProgress = useCallback(
    async (entry: Omit<ReadingHistoryEntry, 'updatedAt'>) => {
      const full: ReadingHistoryEntry = { ...entry, updatedAt: Date.now() };
      setGuest((prev) => ({
        ...prev,
        readingHistory: { ...prev.readingHistory, [entry.mangaId]: full },
      }));
      if (user) {
        const ref = doc(db, 'users', user.uid, 'readingHistory', entry.mangaId);
        const path = `users/${user.uid}/readingHistory/${entry.mangaId}`;
        try {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              chapterId: full.chapterId,
              chapterNumber: full.chapterNumber,
              currentPage: full.currentPage,
              totalPages: full.totalPages,
              bookmarked: full.bookmarked,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              mangaId: full.mangaId,
              userId: user.uid,
              chapterId: full.chapterId,
              chapterNumber: full.chapterNumber,
              currentPage: full.currentPage,
              totalPages: full.totalPages,
              bookmarked: full.bookmarked,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
    },
    [user]
  );

  const toggleMangaBookmark = useCallback(
    async (mangaId: string) => {
      const manga = mangaCatalog.find((m) => m.id === mangaId);
      const existing = guest.readingHistory[mangaId];
      const nextBookmarked = !(existing?.bookmarked ?? false);
      const firstChapter = manga?.chapters[0];
      await saveReadingProgress({
        mangaId,
        chapterId: existing?.chapterId ?? firstChapter?.id ?? `${mangaId}-ch-1`,
        chapterNumber: existing?.chapterNumber ?? firstChapter?.number ?? 1,
        currentPage: existing?.currentPage ?? 1,
        totalPages: existing?.totalPages ?? firstChapter?.pageCount ?? 3,
        bookmarked: nextBookmarked,
      });
      showToast(nextBookmarked ? 'Manga bookmarked' : 'Bookmark removed');
    },
    [guest.readingHistory, mangaCatalog, saveReadingProgress, showToast]
  );

  const createCollection = useCallback(
    async (name: string, description: string) => {
      const cleanName = name.trim().slice(0, 60);
      const cleanDesc = description.trim().slice(0, 240);
      if (!cleanName) return;
      const id = `col_${Date.now()}`;
      const nextCol: PersonalCollection = {
        id,
        name: cleanName,
        description: cleanDesc,
        itemIds: [],
        updatedAt: Date.now(),
      };
      setGuest((prev) => ({
        ...prev,
        collections: [nextCol, ...prev.collections],
      }));
      if (user) {
        const path = `users/${user.uid}/collections/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'collections', id), {
            id,
            userId: user.uid,
            name: cleanName,
            description: cleanDesc,
            itemIds: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }
      showToast(`Collection "${cleanName}" created`);
    },
    [user, showToast]
  );

  const toggleItemInCollection = useCallback(
    async (collectionId: string, itemId: string) => {
      const target = guest.collections.find((c) => c.id === collectionId);
      if (!target) return;
      const exists = target.itemIds.includes(itemId);
      const nextItems = exists
        ? target.itemIds.filter((i) => i !== itemId)
        : [...target.itemIds, itemId].slice(0, 50);

      setGuest((prev) => ({
        ...prev,
        collections: prev.collections.map((c) =>
          c.id === collectionId ? { ...c, itemIds: nextItems, updatedAt: Date.now() } : c
        ),
      }));

      if (user) {
        const ref = doc(db, 'users', user.uid, 'collections', collectionId);
        const path = `users/${user.uid}/collections/${collectionId}`;
        try {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              name: target.name,
              description: target.description,
              itemIds: nextItems,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              id: collectionId,
              userId: user.uid,
              name: target.name,
              description: target.description,
              itemIds: nextItems,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
      showToast(exists ? `Removed from ${target.name}` : `Added to ${target.name}`);
    },
    [guest.collections, user, showToast]
  );

  const deleteCollection = useCallback(
    async (collectionId: string) => {
      setGuest((prev) => ({
        ...prev,
        collections: prev.collections.filter((c) => c.id !== collectionId),
      }));
      if (user) {
        const path = `users/${user.uid}/collections/${collectionId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'collections', collectionId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      }
      showToast('Collection deleted');
    },
    [user, showToast]
  );

  const addSearchHistory = useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setGuest((prev) => ({
      ...prev,
      searchHistory: [clean, ...prev.searchHistory.filter((s) => s.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        8
      ),
    }));
  }, []);

  const clearSearchHistory = useCallback(() => {
    setGuest((prev) => ({ ...prev, searchHistory: [] }));
  }, []);

  const toggleScheduleReminder = useCallback(
    (animeId: string) => {
      setGuest((prev) => {
        const has = prev.scheduleReminders.includes(animeId);
        showToast(has ? 'Episode reminder removed' : 'Episode release reminder enabled');
        return {
          ...prev,
          scheduleReminders: has
            ? prev.scheduleReminders.filter((id) => id !== animeId)
            : [...prev.scheduleReminders, animeId],
        };
      });
    },
    [showToast]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  // Admin operations
  const adminUpsertAnime = useCallback(
    async (item: AnimeItem) => {
      setAnimeCatalog((prev) => {
        const idx = prev.findIndex((a) => a.id === item.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = item;
          return copy;
        }
        return [item, ...prev];
      });
      if (user && isAdmin) {
        const ref = doc(db, 'catalog_overrides', item.id);
        const path = `catalog_overrides/${item.id}`;
        try {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              title: item.title.slice(0, 120),
              titleHi: item.titleHi.slice(0, 140),
              studioOrAuthor: item.studio.slice(0, 80),
              releaseYear: item.releaseYear,
              approvalStatus: item.approvalStatus,
              isFeatured: item.isFeatured,
              genres: item.genres.slice(0, 10),
              providerId: item.providerId.slice(0, 80),
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              id: item.id,
              mediaType: 'anime',
              title: item.title.slice(0, 120),
              titleHi: item.titleHi.slice(0, 140),
              studioOrAuthor: item.studio.slice(0, 80),
              releaseYear: item.releaseYear,
              approvalStatus: item.approvalStatus,
              isFeatured: item.isFeatured,
              genres: item.genres.slice(0, 10),
              providerId: item.providerId.slice(0, 80),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
      showToast(`Saved anime metadata: ${item.title}`);
    },
    [user, isAdmin, showToast]
  );

  const adminToggleAnimeFeatured = useCallback(
    async (animeId: string) => {
      const target = animeCatalog.find((a) => a.id === animeId);
      if (!target) return;
      await adminUpsertAnime({ ...target, isFeatured: !target.isFeatured });
    },
    [animeCatalog, adminUpsertAnime]
  );

  const adminUpsertManga = useCallback(
    async (item: MangaItem) => {
      setMangaCatalog((prev) => {
        const idx = prev.findIndex((m) => m.id === item.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = item;
          return copy;
        }
        return [item, ...prev];
      });
      if (user && isAdmin) {
        const ref = doc(db, 'catalog_overrides', item.id);
        const path = `catalog_overrides/${item.id}`;
        try {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              title: item.title.slice(0, 120),
              titleHi: item.titleHi.slice(0, 140),
              studioOrAuthor: item.author.slice(0, 80),
              releaseYear: item.releaseYear,
              approvalStatus: item.approvalStatus,
              isFeatured: item.isPopular,
              genres: item.genres.slice(0, 10),
              providerId: item.providerId.slice(0, 80),
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              id: item.id,
              mediaType: 'manga',
              title: item.title.slice(0, 120),
              titleHi: item.titleHi.slice(0, 140),
              studioOrAuthor: item.author.slice(0, 80),
              releaseYear: item.releaseYear,
              approvalStatus: item.approvalStatus,
              isFeatured: item.isPopular,
              genres: item.genres.slice(0, 10),
              providerId: item.providerId.slice(0, 80),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
      showToast(`Saved manga metadata: ${item.title}`);
    },
    [user, isAdmin, showToast]
  );

  const adminUpsertProvider = useCallback(
    async (provider: MediaProvider) => {
      setProviders((prev) => {
        const idx = prev.findIndex((p) => p.id === provider.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = provider;
          return copy;
        }
        return [provider, ...prev];
      });
      if (user && isAdmin) {
        const ref = doc(db, 'media_providers', provider.id);
        const path = `media_providers/${provider.id}`;
        try {
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              name: provider.name.slice(0, 100),
              region: provider.region.slice(0, 80),
              apiBaseUrl: provider.apiBaseUrl.slice(0, 240),
              status: provider.status,
              maxQuality: provider.maxQuality,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              id: provider.id,
              name: provider.name.slice(0, 100),
              region: provider.region.slice(0, 80),
              apiBaseUrl: provider.apiBaseUrl.slice(0, 240),
              status: provider.status,
              maxQuality: provider.maxQuality,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
      showToast(`Provider "${provider.name}" updated`);
    },
    [user, isAdmin, showToast]
  );

  const adminAddGenre = useCallback(
    (genre: string) => {
      const clean = genre.trim();
      if (!clean || genres.includes(clean)) return;
      setGenres((prev) => [...prev, clean].sort());
      showToast(`Genre "${clean}" added`);
    },
    [genres, showToast]
  );

  const adminBroadcastNotification = useCallback(
    async (payload: {
      title: string;
      titleHi: string;
      message: string;
      animeId?: string;
      kind: 'episode' | 'chapter' | 'watch_together';
    }) => {
      if (!user || !isAdmin) {
        throw new Error('Administrator sign-in required');
      }
      const idToken = await user.getIdToken();
      const res = await fetch('/api/notifications/broadcast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error('Failed to broadcast notification');
      }
      if (user && isAdmin) {
        const notifId = `notif_${Date.now()}`;
        const path = `notifications/${notifId}`;
        try {
          await setDoc(doc(db, 'notifications', notifId), {
            id: notifId,
            title: payload.title.slice(0, 100),
            titleHi: (payload.titleHi || payload.title).slice(0, 120),
            message: payload.message.slice(0, 280),
            kind: payload.kind,
            ...(payload.animeId ? { animeId: payload.animeId } : {}),
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }
      showToast('Live release notification broadcasted to connected viewers');
    },
    [user, isAdmin, showToast]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value: AppContextValue = {
    route,
    navigate,
    user,
    authReady,
    isAdmin,
    authError,
    signInWithGoogle,
    signOut,
    theme: guest.theme,
    toggleTheme,
    setTheme,
    uiLanguage: guest.uiLanguage,
    setUiLanguage,
    preferredAudio: guest.preferredAudio,
    setPreferredAudio,
    preferredSubtitle: guest.preferredSubtitle,
    setPreferredSubtitle,
    avatarId: guest.avatarId,
    setAvatarId,
    favoriteGenres: guest.favoriteGenres,
    toggleFavoriteGenre,
    profiles: guest.profiles,
    activeProfile,
    switchProfile,
    createProfile,
    deleteProfile,
    animeCatalog,
    mangaCatalog,
    genres,
    characters,
    schedule,
    providers,
    registerAnimeItem,
    registerMangaItem,
    ensureAnimeLoaded,
    ensureMangaLoaded,
    watchlist: guest.watchlist,
    toggleWatchlist,
    toggleFavorite,
    watchHistory: guest.watchHistory,
    saveWatchProgress,
    readingHistory: guest.readingHistory,
    saveReadingProgress,
    toggleMangaBookmark,
    collections: guest.collections,
    createCollection,
    toggleItemInCollection,
    deleteCollection,
    searchHistory: guest.searchHistory,
    addSearchHistory,
    clearSearchHistory,
    scheduleReminders: guest.scheduleReminders,
    toggleScheduleReminder,
    notifications,
    unreadNotificationCount,
    markAllNotificationsRead,
    adminUpsertAnime,
    adminToggleAnimeFeatured,
    adminUpsertManga,
    adminUpsertProvider,
    adminAddGenre,
    adminBroadcastNotification,
    toast,
    showToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
