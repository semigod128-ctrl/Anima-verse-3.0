export type UILanguage = 'en' | 'hi';
export type MediaLanguage = 'Hindi' | 'English' | 'Japanese';
export type SubtitleLanguage = 'English' | 'Hindi' | 'Japanese' | 'Off';
export type ContentType = 'TV Series' | 'Movie' | 'OVA' | 'Special';
export type SeasonName = 'Winter' | 'Spring' | 'Summer' | 'Fall';
export type WatchlistStatus = 'watching' | 'plan_to_watch' | 'completed' | 'on_hold';
export type ReaderMode = 'single' | 'double' | 'vertical';
export type ReaderDirection = 'rtl' | 'ltr';
export type ReaderTheme = 'midnight' | 'sepia' | 'paper';

export interface EpisodeStream {
  quality: '1080p' | '720p' | '480p';
  bitrateMbps: number;
  providerUrl?: string;
}

export interface Episode {
  id: string;
  animeId: string;
  seasonNumber: number;
  number: number;
  title: string;
  titleHi: string;
  synopsis: string;
  durationSeconds: number;
  releaseDate: string;
  thumbnail: string;
  availableAudio: MediaLanguage[];
  availableSubtitles: MediaLanguage[];
  streams: EpisodeStream[];
  providerId: string;
}

export interface AnimeSeason {
  number: number;
  title: string;
  year: number;
  episodeCount: number;
}

export interface AnimeItem {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  nativeTitle: string;
  alternativeTitles: string[];
  synopsis: string;
  synopsisHi: string;
  bannerImage: string;
  posterImage: string;
  accentGradient: string;
  genres: string[];
  releaseYear: number;
  season: SeasonName;
  studio: string;
  contentType: ContentType;
  contentRating: string;
  rating: number;
  popularityRank: number;
  totalEpisodes: number;
  availableAudio: MediaLanguage[];
  availableSubtitles: MediaLanguage[];
  isFeatured: boolean;
  isTrending: boolean;
  isRecentlyAdded: boolean;
  approvalStatus: 'approved' | 'pending' | 'draft';
  providerId: string;
  trailerTagline: string;
  trailerId?: string;
  anilistId?: number;
  siteUrl?: string;
  nextAiringEpisode?: {
    episode: number;
    airingAt: number;
  };
  seasons: AnimeSeason[];
  episodes: Episode[];
  relatedIds: string[];
}

export interface MangaPanel {
  id: string;
  layout: 'wide' | 'split-left' | 'split-right' | 'dramatic';
  artTint: string;
  sceneLabel: string;
  dialogueEn: string;
  dialogueHi: string;
  speaker: string;
  sfx?: string;
}

export interface MangaPage {
  pageNumber: number;
  coverImage?: string;
  panels: MangaPanel[];
}

export interface MangaChapter {
  id: string;
  mangaId: string;
  number: number;
  title: string;
  titleHi: string;
  releaseDate: string;
  pageCount: number;
  availableLanguages: ('English' | 'Hindi')[];
  pages: MangaPage[];
}

export interface MangaItem {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  nativeTitle: string;
  author: string;
  artist: string;
  synopsis: string;
  synopsisHi: string;
  coverImage: string;
  accentGradient: string;
  genres: string[];
  releaseYear: number;
  status: 'Ongoing' | 'Completed';
  rating: number;
  popularityRank: number;
  isPopular: boolean;
  isRecentlyUpdated: boolean;
  approvalStatus: 'approved' | 'pending' | 'draft';
  providerId: string;
  anilistId?: number;
  siteUrl?: string;
  chapters: MangaChapter[];
}

export interface CharacterItem {
  id: string;
  name: string;
  nativeName: string;
  role: 'Protagonist' | 'Deuteragonist' | 'Mentor' | 'Antagonist';
  mediaType: 'anime' | 'manga';
  mediaId: string;
  mediaTitle: string;
  summary: string;
  avatarGradient: string;
}

export interface ScheduleSlot {
  id: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
  timeIST: string;
  animeId: string;
  animeTitle: string;
  animeTitleHi: string;
  episodeNumber: number;
  episodeTitle: string;
  languages: MediaLanguage[];
  posterImage: string;
}

export interface MediaProvider {
  id: string;
  name: string;
  region: string;
  apiBaseUrl: string;
  status: 'active' | 'sandbox' | 'paused';
  supportedLanguages: MediaLanguage[];
  maxQuality: '1080p' | '720p' | '480p';
  licenseType: 'Simulcast + Dub' | 'Manga Tankobon' | 'Theatrical Film';
  catalogCount: number;
}

export interface UserProfile {
  id: string;
  name: string;
  avatarId: string;
  isKids: boolean;
  uiLanguage: UILanguage;
  preferredAudio: MediaLanguage;
  preferredSubtitle: SubtitleLanguage;
}

export interface WatchlistEntry {
  itemId: string;
  mediaType: 'anime' | 'manga';
  status: WatchlistStatus;
  isFavorite: boolean;
  updatedAt: number;
}

export interface WatchHistoryEntry {
  episodeId: string;
  animeId: string;
  progressSeconds: number;
  durationSeconds: number;
  completed: boolean;
  updatedAt: number;
}

export interface ReadingHistoryEntry {
  mangaId: string;
  chapterId: string;
  chapterNumber: number;
  currentPage: number;
  totalPages: number;
  bookmarked: boolean;
  updatedAt: number;
}

export interface PersonalCollection {
  id: string;
  name: string;
  description: string;
  itemIds: string[];
  updatedAt: number;
}

export interface PlatformNotification {
  id: string;
  title: string;
  titleHi: string;
  message: string;
  animeId?: string;
  mangaId?: string;
  createdAt: number;
  read: boolean;
  kind: 'episode' | 'chapter' | 'watch_together';
}

export interface WatchTogetherParticipant {
  id: string;
  name: string;
  isHost: boolean;
  avatarId: string;
}

export interface WatchTogetherMessage {
  id: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface WatchTogetherRoomState {
  roomId: string;
  roomName: string;
  animeId: string;
  episodeId: string;
  isPlaying: boolean;
  currentTime: number;
  playbackRate: number;
  participants: WatchTogetherParticipant[];
  messages: WatchTogetherMessage[];
}

export type RouteView =
  | { page: 'home' }
  | { page: 'anime'; presetType?: ContentType; presetGenre?: string; presetLetter?: string; presetLanguage?: MediaLanguage }
  | { page: 'anime-detail'; animeId: string }
  | { page: 'watch'; animeId: string; episodeId: string; openTrailer?: boolean }
  | { page: 'manga'; presetGenre?: string }
  | { page: 'manga-detail'; mangaId: string }
  | { page: 'read'; mangaId: string; chapterId: string }
  | { page: 'schedule' }
  | { page: 'watch-together'; roomId?: string; animeId?: string; episodeId?: string }
  | { page: 'dashboard'; tab?: string }
  | { page: 'admin' };
