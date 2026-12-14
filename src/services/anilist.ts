import {
  buildRealChapters,
  buildRealEpisodes,
  GENRES,
  SAMPLE_ANIME_CATALOG,
  SAMPLE_CHARACTERS,
  SAMPLE_MANGA_CATALOG,
  WEEKLY_SCHEDULE,
} from '../data/catalog.ts';
import type {
  AnimeItem,
  CharacterItem,
  ContentType,
  Episode,
  MangaItem,
  MediaLanguage,
  ScheduleSlot,
  SeasonName,
} from '../types/index.ts';

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

interface AniListRawMedia {
  id: number;
  siteUrl?: string | null;
  title?: {
    english?: string | null;
    romaji?: string | null;
    native?: string | null;
  };
  synonyms?: string[] | null;
  description?: string | null;
  format?: string | null;
  status?: string | null;
  episodes?: number | null;
  chapters?: number | null;
  duration?: number | null;
  season?: string | null;
  seasonYear?: number | null;
  startDate?: { year?: number | null } | null;
  averageScore?: number | null;
  popularity?: number | null;
  genres?: string[] | null;
  coverImage?: { extraLarge?: string | null; large?: string | null } | null;
  bannerImage?: string | null;
  trailer?: { id?: string | null; site?: string | null } | null;
  studios?: { nodes?: Array<{ name?: string | null }> | null } | null;
  staff?: { nodes?: Array<{ name?: { full?: string | null } | null }> | null } | null;
  streamingEpisodes?: Array<{
    title?: string | null;
    thumbnail?: string | null;
    url?: string | null;
    site?: string | null;
  }> | null;
  characters?: {
    nodes?: Array<{
      id: number;
      name?: { full?: string | null; native?: string | null } | null;
    }> | null;
  } | null;
  relations?: {
    nodes?: Array<{ id: number; type?: string | null }> | null;
  } | null;
  nextAiringEpisode?: {
    episode: number;
    airingAt: number;
  } | null;
}

interface AniListRawSchedule {
  id: number;
  airingAt: number;
  episode: number;
  media?: {
    id: number;
    isAdult?: boolean | null;
    title?: { english?: string | null; romaji?: string | null } | null;
    coverImage?: { extraLarge?: string | null; large?: string | null } | null;
  } | null;
}

export interface LiveCatalogBundle {
  anime: AnimeItem[];
  manga: MangaItem[];
  characters: CharacterItem[];
  schedule: ScheduleSlot[];
  genres: string[];
  fetchedAt: number;
  source: 'anilist-live' | 'curated-fallback';
}

const ACCENT_PALETTES = [
  'from-[#8B5CF6]/40 via-[#111522] to-[#06B6D4]/30',
  'from-[#06B6D4]/40 via-[#111522] to-[#8B5CF6]/35',
  'from-[#EC4899]/35 via-[#111522] to-[#8B5CF6]/35',
  'from-[#F59E0B]/35 via-[#111522] to-[#EF4444]/30',
  'from-[#10B981]/35 via-[#111522] to-[#06B6D4]/30',
  'from-[#6366F1]/40 via-[#111522] to-[#EC4899]/25',
];

const CURATED_ANIME_MAP = new Map<string, AnimeItem>(
  SAMPLE_ANIME_CATALOG.map((item) => [item.id, item])
);
const CURATED_MANGA_MAP = new Map<string, MangaItem>(
  SAMPLE_MANGA_CATALOG.map((item) => [item.id, item])
);

const dynamicAnimeCache = new Map<string, AnimeItem>();
const dynamicMangaCache = new Map<string, MangaItem>();
let liveBundleCache: LiveCatalogBundle | null = null;
let inflightCatalogPromise: Promise<LiveCatalogBundle> | null = null;

function stripHtml(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapFormat(format?: string | null): ContentType {
  if (format === 'MOVIE') return 'Movie';
  if (format === 'OVA' || format === 'ONA') return 'OVA';
  if (format === 'SPECIAL') return 'Special';
  return 'TV Series';
}

function mapSeason(season?: string | null): SeasonName {
  if (season === 'WINTER') return 'Winter';
  if (season === 'SPRING') return 'Spring';
  if (season === 'SUMMER') return 'Summer';
  return 'Fall';
}

function slugify(text: string, fallbackId: number): string {
  const s = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
  return s || `anime-${fallbackId}`;
}

function determineLanguages(score: number, popularity: number): MediaLanguage[] {
  if (popularity >= 80000 || score >= 78) {
    return ['Hindi', 'English', 'Japanese'];
  }
  if (popularity >= 25000) {
    return ['English', 'Japanese'];
  }
  return ['Japanese', 'English'];
}

function buildEpisodesFromAniList(
  animeId: string,
  raw: AniListRawMedia,
  fallbackThumb: string,
  availableAudio: MediaLanguage[],
  releaseYear: number
): Episode[] {
  const durationSec = Math.max(12, raw.duration || 24) * 60;
  const streaming = (raw.streamingEpisodes ?? []).filter((e) => e?.title);

  if (streaming.length > 0) {
    // Parse streamingEpisodes cleanly (often ordered newest or oldest)
    const parsed = streaming.slice(0, 24).map((se, idx) => {
      const rawTitle = (se.title || `Episode ${idx + 1}`).trim();
      const match = rawTitle.match(/(?:Episode|Ep\.?)\s*(\d+)\s*[-–:]?\s*(.*)/i);
      const epNum = match ? Number(match[1]) : idx + 1;
      const cleanTitle = match && match[2]?.trim() ? match[2].trim() : rawTitle;
      return {
        num: Number.isFinite(epNum) && epNum > 0 ? epNum : idx + 1,
        title: cleanTitle.slice(0, 120),
        thumb: se.thumbnail || fallbackThumb,
      };
    });

    parsed.sort((a, b) => a.num - b.num);
    // Deduplicate episode numbers
    const unique: typeof parsed = [];
    const seen = new Set<number>();
    for (const p of parsed) {
      if (!seen.has(p.num)) {
        seen.add(p.num);
        unique.push(p);
      }
    }

    return unique.slice(0, 24).map((ep) => ({
      id: `${animeId}-ep-${ep.num}`,
      animeId,
      seasonNumber: 1,
      number: ep.num,
      title: ep.title,
      titleHi: `एपिसोड ${ep.num}: ${ep.title}`,
      synopsis: `Official simulcast Episode ${ep.num} available with ${availableAudio.join(', ')} audio & subtitle support.`,
      durationSeconds: durationSec,
      releaseDate: `${releaseYear}-01-${String(((ep.num - 1) % 28) + 1).padStart(2, '0')}`,
      thumbnail: ep.thumb,
      availableAudio,
      availableSubtitles: ['English', 'Hindi', 'Japanese'],
      streams: [
        { quality: '1080p', bitrateMbps: 6.4 },
        { quality: '720p', bitrateMbps: 3.2 },
        { quality: '480p', bitrateMbps: 1.5 },
      ],
      providerId: 'prov-anilist-live',
    }));
  }

  const totalCount =
    raw.format === 'MOVIE'
      ? 1
      : Math.max(1, Math.min(raw.episodes || (raw.nextAiringEpisode ? raw.nextAiringEpisode.episode - 1 : 12), 12));

  return buildRealEpisodes(
    animeId,
    totalCount,
    fallbackThumb,
    availableAudio,
    ['English', 'Hindi', 'Japanese'],
    'prov-anilist-live',
    raw.format === 'MOVIE'
      ? [[`${raw.title?.english || raw.title?.romaji || 'Feature Film'} (Full Movie)`, 'पूर्ण फिल्म', 'Full theatrical anime feature.']]
      : [],
    durationSec,
    releaseYear
  );
}

function normalizeAniListAnime(
  raw: AniListRawMedia,
  rank: number,
  flags: { isFeatured?: boolean; isTrending?: boolean; isRecentlyAdded?: boolean } = {}
): AnimeItem {
  const id = `anilist-${raw.id}`;
  const curated = CURATED_ANIME_MAP.get(id);

  const title = (raw.title?.english || raw.title?.romaji || curated?.title || `Anime #${raw.id}`).trim();
  const nativeTitle = (raw.title?.native || curated?.nativeTitle || title).trim();
  const posterImage =
    raw.coverImage?.extraLarge || raw.coverImage?.large || curated?.posterImage || '';
  const bannerImage = raw.bannerImage || curated?.bannerImage || posterImage;
  const synopsis = stripHtml(raw.description) || curated?.synopsis || 'Official anime series from AniList live catalog.';
  const year = raw.seasonYear || raw.startDate?.year || curated?.releaseYear || 2025;
  const rating = raw.averageScore ? Number((raw.averageScore / 10).toFixed(1)) : curated?.rating ?? 8.2;
  const trailerId =
    raw.trailer?.site === 'youtube' && raw.trailer.id ? raw.trailer.id.trim() : curated?.trailerId;
  const studio = raw.studios?.nodes?.[0]?.name || curated?.studio || 'Animation Studio';
  const genres =
    raw.genres && raw.genres.length > 0
      ? raw.genres.slice(0, 4)
      : curated?.genres ?? ['Action', 'Adventure'];
  const contentType = curated?.contentType ?? mapFormat(raw.format);
  const availableAudio =
    curated?.availableAudio ?? determineLanguages(raw.averageScore ?? 75, raw.popularity ?? 50000);
  const totalEpisodes =
    raw.episodes ||
    (raw.nextAiringEpisode ? Math.max(1, raw.nextAiringEpisode.episode - 1) : curated?.totalEpisodes ?? 12);

  const episodes =
    curated && curated.episodes.length >= 4
      ? curated.episodes
      : buildEpisodesFromAniList(id, raw, bannerImage || posterImage, availableAudio, year);

  const relatedIds = (raw.relations?.nodes ?? [])
    .filter((n) => n.type === 'ANIME')
    .map((n) => `anilist-${n.id}`)
    .slice(0, 4);

  const altTitles = Array.from(
    new Set(
      [raw.title?.romaji, ...(raw.synonyms ?? []).slice(0, 2), ...(curated?.alternativeTitles ?? [])]
        .filter((s): s is string => Boolean(s && s.trim() && s !== title))
    )
  ).slice(0, 3);

  return {
    id,
    anilistId: raw.id,
    slug: curated?.slug ?? slugify(title, raw.id),
    title,
    titleHi: curated?.titleHi ?? title,
    nativeTitle,
    alternativeTitles: altTitles.length > 0 ? altTitles : [nativeTitle],
    synopsis: synopsis.slice(0, 520),
    synopsisHi: curated?.synopsisHi ?? synopsis.slice(0, 520),
    bannerImage,
    posterImage,
    accentGradient: curated?.accentGradient ?? ACCENT_PALETTES[rank % ACCENT_PALETTES.length],
    genres,
    releaseYear: year,
    season: mapSeason(raw.season),
    studio,
    contentType,
    contentRating: curated?.contentRating ?? 'PG-13',
    rating,
    popularityRank: rank,
    totalEpisodes,
    availableAudio,
    availableSubtitles: ['English', 'Hindi', 'Japanese'],
    isFeatured: Boolean(flags.isFeatured || curated?.isFeatured),
    isTrending: Boolean(flags.isTrending || curated?.isTrending),
    isRecentlyAdded: Boolean(flags.isRecentlyAdded || curated?.isRecentlyAdded || raw.status === 'RELEASING'),
    approvalStatus: 'approved',
    providerId: 'prov-anilist-live',
    trailerTagline:
      curated?.trailerTagline ??
      `${availableAudio.join(' · ')} — ${raw.status === 'RELEASING' ? 'Currently Airing Simulcast' : 'Complete Series'}`,
    trailerId,
    siteUrl: raw.siteUrl || `https://anilist.co/anime/${raw.id}`,
    nextAiringEpisode: raw.nextAiringEpisode ?? undefined,
    seasons: curated?.seasons ?? [
      { number: 1, title: `${mapSeason(raw.season)} ${year}`, year, episodeCount: totalEpisodes },
    ],
    episodes,
    relatedIds: relatedIds.length > 0 ? relatedIds : curated?.relatedIds ?? [],
  };
}

function normalizeAniListManga(raw: AniListRawMedia, rank: number): MangaItem {
  const id = `anilist-manga-${raw.id}`;
  const curated = CURATED_MANGA_MAP.get(id);
  const title = (raw.title?.english || raw.title?.romaji || curated?.title || `Manga #${raw.id}`).trim();
  const nativeTitle = (raw.title?.native || curated?.nativeTitle || title).trim();
  const coverImage = raw.coverImage?.extraLarge || raw.coverImage?.large || curated?.coverImage || '';
  const synopsis = stripHtml(raw.description) || curated?.synopsis || 'Popular manga series from AniList live catalog.';
  const year = raw.startDate?.year || curated?.releaseYear || 2020;
  const rating = raw.averageScore ? Number((raw.averageScore / 10).toFixed(1)) : curated?.rating ?? 8.4;
  const author = raw.staff?.nodes?.[0]?.name?.full || curated?.author || 'Manga Creator';
  const genres =
    raw.genres && raw.genres.length > 0 ? raw.genres.slice(0, 4) : curated?.genres ?? ['Action', 'Adventure'];
  const status = raw.status === 'FINISHED' ? 'Completed' : 'Ongoing';

  return {
    id,
    anilistId: raw.id,
    slug: curated?.slug ?? slugify(title, raw.id),
    title,
    titleHi: curated?.titleHi ?? `${title} (मंगा)`,
    nativeTitle,
    author,
    artist: curated?.artist ?? author,
    synopsis: synopsis.slice(0, 480),
    synopsisHi: curated?.synopsisHi ?? synopsis.slice(0, 480),
    coverImage,
    accentGradient: curated?.accentGradient ?? ACCENT_PALETTES[rank % ACCENT_PALETTES.length],
    genres,
    releaseYear: year,
    status,
    rating,
    popularityRank: rank,
    isPopular: rank <= 8 || Boolean(curated?.isPopular),
    isRecentlyUpdated: status === 'Ongoing' || Boolean(curated?.isRecentlyUpdated),
    approvalStatus: 'approved',
    providerId: 'prov-mangaplus-digital',
    siteUrl: raw.siteUrl || `https://anilist.co/manga/${raw.id}`,
    chapters: curated?.chapters ?? buildRealChapters(id, title, coverImage, title.split(' ')[0] || 'Hero', year),
  };
}

async function queryAniList<T>(query: string, variables?: Record<string, unknown>): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    const resp = await fetch(ANILIST_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { data?: T };
    return json.data ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const ANIME_FIELDS_FRAGMENT = `
  id
  siteUrl
  title { english romaji native }
  synonyms
  description(asHtml: false)
  format
  status
  episodes
  duration
  season
  seasonYear
  startDate { year }
  averageScore
  popularity
  genres
  coverImage { extraLarge large }
  bannerImage
  trailer { id site }
  studios(isMain: true) { nodes { name } }
  streamingEpisodes { title thumbnail url site }
  nextAiringEpisode { episode airingAt }
  characters(perPage: 1, sort: ROLE) {
    nodes { id name { full native } }
  }
  relations {
    nodes { id type }
  }
`;

const MANGA_FIELDS_FRAGMENT = `
  id
  siteUrl
  title { english romaji native }
  description(asHtml: false)
  status
  chapters
  startDate { year }
  averageScore
  popularity
  genres
  coverImage { extraLarge large }
  staff(perPage: 1) { nodes { name { full } } }
`;

function dayNameIST(unixSec: number): ScheduleSlot['day'] {
  const istMs = unixSec * 1000 + 5.5 * 60 * 60 * 1000;
  const d = new Date(istMs);
  const days: ScheduleSlot['day'][] = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
  ];
  return days[d.getUTCDay()] ?? 'Sunday';
}

function timeIST(unixSec: number): string {
  const istMs = unixSec * 1000 + 5.5 * 60 * 60 * 1000;
  const d = new Date(istMs);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm} IST`;
}

async function fetchLiveCatalogBundle(): Promise<LiveCatalogBundle> {
  const nowSec = Math.floor(Date.now() / 1000);
  const nextWeekSec = nowSec + 7 * 24 * 60 * 60;

  const query = `
    query ($start: Int, $end: Int) {
      trending: Page(page: 1, perPage: 12) {
        media(type: ANIME, sort: [TRENDING_DESC, POPULARITY_DESC], isAdult: false) {
          ${ANIME_FIELDS_FRAGMENT}
        }
      }
      popular: Page(page: 1, perPage: 14) {
        media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
          ${ANIME_FIELDS_FRAGMENT}
        }
      }
      movies: Page(page: 1, perPage: 6) {
        media(type: ANIME, format: MOVIE, sort: POPULARITY_DESC, isAdult: false) {
          ${ANIME_FIELDS_FRAGMENT}
        }
      }
      manga: Page(page: 1, perPage: 12) {
        media(type: MANGA, sort: [TRENDING_DESC, POPULARITY_DESC], isAdult: false) {
          ${MANGA_FIELDS_FRAGMENT}
        }
      }
      schedule: Page(page: 1, perPage: 28) {
        airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) {
          id
          airingAt
          episode
          media {
            id
            isAdult
            title { english romaji }
            coverImage { extraLarge large }
          }
        }
      }
    }
  `;

  const data = await queryAniList<{
    trending?: { media?: AniListRawMedia[] };
    popular?: { media?: AniListRawMedia[] };
    movies?: { media?: AniListRawMedia[] };
    manga?: { media?: AniListRawMedia[] };
    schedule?: { airingSchedules?: AniListRawSchedule[] };
  }>(query, { start: nowSec, end: nextWeekSec });

  if (!data) {
    return {
      anime: SAMPLE_ANIME_CATALOG,
      manga: SAMPLE_MANGA_CATALOG,
      characters: SAMPLE_CHARACTERS,
      schedule: WEEKLY_SCHEDULE,
      genres: GENRES,
      fetchedAt: Date.now(),
      source: 'curated-fallback',
    };
  }

  const animeById = new Map<string, AnimeItem>();
  const characterMap = new Map<string, CharacterItem>();
  for (const ch of SAMPLE_CHARACTERS) {
    characterMap.set(ch.id, ch);
  }

  let rank = 1;

  // 1. Seed our 6 flagship curated real titles first (Solo Leveling, JJK, Demon Slayer, One Piece, Frieren, Dandadan)
  // so Spotlight always has crisp widescreen banners and complete Hindi + English dub tracks
  for (const curated of SAMPLE_ANIME_CATALOG.slice(0, 6)) {
    animeById.set(curated.id, { ...curated, popularityRank: rank++ });
  }

  // 2. Merge live AniList Trending Now
  for (const [idx, raw] of (data.trending?.media ?? []).entries()) {
    const id = `anilist-${raw.id}`;
    const existing = animeById.get(id);
    const normalized = normalizeAniListAnime(raw, existing?.popularityRank ?? rank++, {
      isFeatured: idx < 3 && Boolean(raw.bannerImage),
      isTrending: true,
      isRecentlyAdded: true,
    });
    animeById.set(id, normalized);
    dynamicAnimeCache.set(id, normalized);

    const lead = raw.characters?.nodes?.[0];
    if (lead?.name?.full) {
      const charId = `anilist-char-${lead.id}`;
      if (!characterMap.has(charId)) {
        characterMap.set(charId, {
          id: charId,
          name: lead.name.full,
          nativeName: lead.name.native || lead.name.full,
          role: 'Protagonist',
          mediaType: 'anime',
          mediaId: id,
          mediaTitle: normalized.title,
          summary: `Main character from ${normalized.title} (${normalized.studio}).`,
          avatarGradient: 'from-[#8B5CF6] to-[#06B6D4]',
        });
      }
    }
  }

  // 3. Merge live AniList Popular + Movies
  for (const raw of [...(data.popular?.media ?? []), ...(data.movies?.media ?? [])]) {
    const id = `anilist-${raw.id}`;
    if (!animeById.has(id)) {
      const normalized = normalizeAniListAnime(raw, rank++, {
        isFeatured: false,
        isTrending: false,
        isRecentlyAdded: raw.status === 'RELEASING',
      });
      animeById.set(id, normalized);
      dynamicAnimeCache.set(id, normalized);
    }
  }

  // 4. Ensure remaining curated classics are included if not already returned
  for (const curated of SAMPLE_ANIME_CATALOG) {
    if (!animeById.has(curated.id)) {
      animeById.set(curated.id, { ...curated, popularityRank: rank++ });
    }
  }

  // 5. Merge Manga catalog (curated flagship + live AniList trending manga)
  const mangaById = new Map<string, MangaItem>();
  let mRank = 1;
  for (const curated of SAMPLE_MANGA_CATALOG) {
    mangaById.set(curated.id, { ...curated, popularityRank: mRank++ });
  }
  for (const raw of data.manga?.media ?? []) {
    const id = `anilist-manga-${raw.id}`;
    if (!mangaById.has(id)) {
      const normalized = normalizeAniListManga(raw, mRank++);
      mangaById.set(id, normalized);
      dynamicMangaCache.set(id, normalized);
    }
  }

  // 6. Build Weekly Airing Schedule from AniList live airingSchedules (falling back cleanly per day)
  const liveSchedule: ScheduleSlot[] = [];
  const seenSchedule = new Set<string>();
  for (const slot of data.schedule?.airingSchedules ?? []) {
    if (!slot.media || slot.media.isAdult) continue;
    const animeId = `anilist-${slot.media.id}`;
    const title = slot.media.title?.english || slot.media.title?.romaji;
    if (!title) continue;
    const day = dayNameIST(slot.airingAt);
    const dedupeKey = `${day}-${animeId}`;
    if (seenSchedule.has(dedupeKey)) continue;
    seenSchedule.add(dedupeKey);

    const existingAnime = animeById.get(animeId);
    liveSchedule.push({
      id: `al-sch-${slot.id}`,
      day,
      timeIST: timeIST(slot.airingAt),
      animeId,
      animeTitle: title,
      animeTitleHi: existingAnime?.titleHi ?? title,
      episodeNumber: slot.episode,
      episodeTitle: `Episode ${slot.episode} Simulcast`,
      languages: existingAnime?.availableAudio ?? ['Japanese', 'English', 'Hindi'],
      posterImage:
        slot.media.coverImage?.extraLarge ||
        slot.media.coverImage?.large ||
        existingAnime?.posterImage ||
        '',
    });
  }

  // Ensure every day has at least 1 entry by topping up from curated schedule if sparse
  const schedule = liveSchedule.length >= 7 ? liveSchedule.slice(0, 21) : [...liveSchedule, ...WEEKLY_SCHEDULE];

  const allGenres = Array.from(
    new Set([
      ...GENRES,
      ...Array.from(animeById.values()).flatMap((a) => a.genres),
      ...Array.from(mangaById.values()).flatMap((m) => m.genres),
    ])
  ).sort();

  return {
    anime: Array.from(animeById.values()),
    manga: Array.from(mangaById.values()),
    characters: Array.from(characterMap.values()).slice(0, 18),
    schedule,
    genres: allGenres,
    fetchedAt: Date.now(),
    source: 'anilist-live',
  };
}

export async function getLiveCatalog(): Promise<LiveCatalogBundle> {
  if (liveBundleCache && Date.now() - liveBundleCache.fetchedAt < CACHE_TTL_MS) {
    return liveBundleCache;
  }
  if (!inflightCatalogPromise) {
    inflightCatalogPromise = fetchLiveCatalogBundle()
      .then((bundle) => {
        liveBundleCache = bundle;
        return bundle;
      })
      .finally(() => {
        inflightCatalogPromise = null;
      });
  }
  return inflightCatalogPromise;
}

export async function getAnimeById(id: string): Promise<AnimeItem | null> {
  const bundle = await getLiveCatalog();
  const fromBundle = bundle.anime.find((a) => a.id === id);
  if (fromBundle) return fromBundle;

  const fromDynamic = dynamicAnimeCache.get(id);
  if (fromDynamic) return fromDynamic;

  const match = id.match(/^anilist-(\d+)$/);
  if (!match) return null;
  const anilistId = Number(match[1]);

  const query = `
    query ($id: Int) {
      Media(id: $id, type: ANIME, isAdult: false) {
        ${ANIME_FIELDS_FRAGMENT}
      }
    }
  `;
  const data = await queryAniList<{ Media?: AniListRawMedia }>(query, { id: anilistId });
  if (!data?.Media) return null;

  const normalized = normalizeAniListAnime(data.Media, bundle.anime.length + 1);
  dynamicAnimeCache.set(id, normalized);
  return normalized;
}

export async function getMangaById(id: string): Promise<MangaItem | null> {
  const bundle = await getLiveCatalog();
  const fromBundle = bundle.manga.find((m) => m.id === id);
  if (fromBundle) return fromBundle;

  const fromDynamic = dynamicMangaCache.get(id);
  if (fromDynamic) return fromDynamic;

  const match = id.match(/^anilist-manga-(\d+)$/);
  if (!match) return null;
  const anilistId = Number(match[1]);

  const query = `
    query ($id: Int) {
      Media(id: $id, type: MANGA, isAdult: false) {
        ${MANGA_FIELDS_FRAGMENT}
      }
    }
  `;
  const data = await queryAniList<{ Media?: AniListRawMedia }>(query, { id: anilistId });
  if (!data?.Media) return null;

  const normalized = normalizeAniListManga(data.Media, bundle.manga.length + 1);
  dynamicMangaCache.set(id, normalized);
  return normalized;
}

export async function searchAniListLive(searchTerm: string): Promise<{
  anime: AnimeItem[];
  movies: AnimeItem[];
  manga: MangaItem[];
}> {
  const clean = searchTerm.trim().slice(0, 80);
  if (clean.length < 2) {
    return { anime: [], movies: [], manga: [] };
  }

  const query = `
    query ($search: String) {
      anime: Page(page: 1, perPage: 8) {
        media(search: $search, type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
          ${ANIME_FIELDS_FRAGMENT}
        }
      }
      manga: Page(page: 1, perPage: 6) {
        media(search: $search, type: MANGA, sort: POPULARITY_DESC, isAdult: false) {
          ${MANGA_FIELDS_FRAGMENT}
        }
      }
    }
  `;

  const data = await queryAniList<{
    anime?: { media?: AniListRawMedia[] };
    manga?: { media?: AniListRawMedia[] };
  }>(query, { search: clean });

  if (!data) {
    return { anime: [], movies: [], manga: [] };
  }

  const normalizedAnime = (data.anime?.media ?? []).map((raw, idx) => {
    const item = normalizeAniListAnime(raw, idx + 1);
    dynamicAnimeCache.set(item.id, item);
    return item;
  });

  const normalizedManga = (data.manga?.media ?? []).map((raw, idx) => {
    const item = normalizeAniListManga(raw, idx + 1);
    dynamicMangaCache.set(item.id, item);
    return item;
  });

  return {
    anime: normalizedAnime.filter((a) => a.contentType !== 'Movie'),
    movies: normalizedAnime.filter((a) => a.contentType === 'Movie'),
    manga: normalizedManga,
  };
}
