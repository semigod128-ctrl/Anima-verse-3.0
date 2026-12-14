import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  Plus,
  Star,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { t } from '../i18n/translations.ts';
import type { AnimeItem, MediaLanguage } from '../types/index.ts';
import { MediaImage } from './MediaImage.tsx';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const HOME_ALPHABET = ['All', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

export const HomePage: React.FC = () => {
  const {
    animeCatalog,
    mangaCatalog,
    uiLanguage,
    preferredAudio,
    favoriteGenres,
    watchlist,
    toggleWatchlist,
    watchHistory,
    readingHistory,
    navigate,
  } = useApp();

  const featuredAnime = useMemo(
    () => animeCatalog.filter((a) => a.isFeatured && a.approvalStatus === 'approved'),
    [animeCatalog]
  );

  const [heroIndex, setHeroIndex] = useState(0);
  const [trailerAnime, setTrailerAnime] = useState<AnimeItem | null>(null);
  const [episodeLangFilter, setEpisodeLangFilter] = useState<'All' | MediaLanguage>('All');
  const [chartPeriod, setChartPeriod] = useState<'today' | 'week' | 'month'>('today');

  useEffect(() => {
    if (featuredAnime.length <= 1 || trailerAnime) return;
    const interval = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % featuredAnime.length);
    }, 7500);
    return () => window.clearInterval(interval);
  }, [featuredAnime.length, trailerAnime]);

  const activeHero = featuredAnime[heroIndex % Math.max(1, featuredAnime.length)] ?? animeCatalog[0];

  const trendingAnime = useMemo(
    () => animeCatalog.filter((a) => a.isTrending && a.approvalStatus === 'approved'),
    [animeCatalog]
  );

  const recentlyAddedAnime = useMemo(
    () => animeCatalog.filter((a) => a.isRecentlyAdded && a.approvalStatus === 'approved'),
    [animeCatalog]
  );

  // Top Charts ranked by Today / Week / Month (Miruro / AniKoto pattern)
  const topChartAnime = useMemo(() => {
    const approved = animeCatalog.filter((a) => a.approvalStatus === 'approved');
    if (chartPeriod === 'week') {
      return [...approved].sort((a, b) => b.rating - a.rating);
    }
    if (chartPeriod === 'month') {
      return [...approved].sort(
        (a, b) => b.totalEpisodes - a.totalEpisodes || a.popularityRank - b.popularityRank
      );
    }
    return [...approved].sort((a, b) => a.popularityRank - b.popularityRank);
  }, [animeCatalog, chartPeriod]);

  // Smart Recommendations computed from user's favorite genres, watch history, and preferred audio
  const recommendedAnime = useMemo(() => {
    const genreSet = new Set(favoriteGenres);
    const watchedAnimeIds = new Set(Object.values(watchHistory).map((w) => w.animeId));
    return [...animeCatalog]
      .filter((a) => a.approvalStatus === 'approved')
      .map((item) => {
        const genreHits = item.genres.filter((g) => genreSet.has(g));
        const audioBonus = item.availableAudio.includes(preferredAudio) ? 14 : 0;
        const freshBonus = watchedAnimeIds.has(item.id) ? 0 : 8;
        const score = item.rating * 10 + genreHits.length * 16 + audioBonus + freshBonus;
        const reason =
          genreHits.length > 0
            ? `${genreHits.slice(0, 2).join(' · ')} match`
            : `${preferredAudio} audio available`;
        return { item, score, reason };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
  }, [animeCatalog, favoriteGenres, preferredAudio, watchHistory]);

  const latestEpisodes = useMemo(() => {
    return animeCatalog
      .filter((a) => a.approvalStatus === 'approved' && a.episodes.length > 0)
      .filter((a) =>
        episodeLangFilter === 'All' ? true : a.availableAudio.includes(episodeLangFilter)
      )
      .map((anime) => {
        const ep = anime.episodes[anime.episodes.length - 1];
        return { anime, ep };
      })
      .slice(0, 6);
  }, [animeCatalog, episodeLangFilter]);

  const continueWatchingItems = useMemo(() => {
    return Object.values(watchHistory)
      .filter((w) => !w.completed && w.progressSeconds > 5)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 4)
      .map((entry) => {
        const anime = animeCatalog.find((a) => a.id === entry.animeId);
        const ep = anime?.episodes.find((e) => e.id === entry.episodeId);
        return anime && ep ? { entry, anime, ep } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [watchHistory, animeCatalog]);

  const continueReadingItems = useMemo(() => {
    return Object.values(readingHistory)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 4)
      .map((entry) => {
        const manga = mangaCatalog.find((m) => m.id === entry.mangaId);
        return manga ? { entry, manga } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [readingHistory, mangaCatalog]);

  const popularManga = useMemo(
    () => [...mangaCatalog].sort((a, b) => a.popularityRank - b.popularityRank),
    [mangaCatalog]
  );

  return (
    <div className="pb-20">
      {/* A. Cinematic Rotating Spotlight Hero (Miruro / ReAnime aesthetic) */}
      {activeHero && (
        <section className="relative w-full min-h-[540px] lg:min-h-[620px] overflow-hidden border-b border-slate-200 dark:border-white/8">
          <div className="absolute inset-0">
            <MediaImage
              src={activeHero.bannerImage}
              alt={activeHero.title}
              priority
              className="w-full h-full object-cover object-center transition-opacity duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#090B12] via-[#090B12]/82 to-[#090B12]/20" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#090B12] via-transparent to-[#090B12]/30" />
          </div>

          <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-14 lg:pt-28 lg:pb-16 flex flex-col justify-end min-h-[540px] lg:min-h-[620px]">
            <div className="max-w-2xl space-y-5">
              {/* Spotlight index & unboxed metadata */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-medium text-slate-300">
                <span className="font-mono text-[#06B6D4] font-semibold">
                  #{heroIndex + 1} Spotlight
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeHero.contentType}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{activeHero.releaseYear}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-amber-300 font-mono tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-300" />
                  {activeHero.rating.toFixed(1)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeHero.genres.join(' / ')}</span>
              </div>

              <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-[56px] leading-[1.08] tracking-tight text-white">
                {uiLanguage === 'hi' ? activeHero.titleHi : activeHero.title}
              </h1>

              <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-xl">
                {uiLanguage === 'hi' ? activeHero.synopsisHi : activeHero.synopsis}
              </p>

              <p className="text-xs text-slate-300/85 font-mono tabular-nums">
                {activeHero.totalEpisodes} {activeHero.totalEpisodes === 1 ? 'Film' : 'Episodes'} ·
                Audio: {activeHero.availableAudio.join(' / ')} · Subtitles:{' '}
                {activeHero.availableSubtitles.join(' / ')}
              </p>

              {/* Hero Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    navigate({
                      page: 'watch',
                      animeId: activeHero.id,
                      episodeId: activeHero.episodes[0]?.id ?? `${activeHero.id}-ep-1`,
                    })
                  }
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>{t(uiLanguage, 'watchNow')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTrailerAnime(activeHero)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-medium text-sm backdrop-blur-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>{t(uiLanguage, 'watchTrailer')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate({ page: 'anime-detail', animeId: activeHero.id })}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/20 hover:bg-white/10 text-white font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Info className="w-4 h-4" />
                  <span>{t(uiLanguage, 'viewDetails')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleWatchlist(activeHero.id, 'anime', 'plan_to_watch')}
                  aria-label="Toggle watchlist"
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-white/20 hover:bg-white/10 text-white font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {watchlist[activeHero.id] ? (
                    <>
                      <Check className="w-4 h-4 text-[#06B6D4]" />
                      <span>{t(uiLanguage, 'inWatchlist')}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>{t(uiLanguage, 'addToWatchlist')}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Slide Controls */}
            {featuredAnime.length > 1 && (
              <div className="mt-10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {featuredAnime.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setHeroIndex(idx)}
                      aria-label={`Show featured anime ${item.title}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === heroIndex % featuredAnime.length
                          ? 'w-10 bg-[#8B5CF6]'
                          : 'w-4 bg-white/30 hover:bg-white/50'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setHeroIndex((prev) => (prev - 1 + featuredAnime.length) % featuredAnime.length)
                    }
                    aria-label="Previous featured anime"
                    className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroIndex((prev) => (prev + 1) % featuredAnime.length)}
                    aria-label="Next featured anime"
                    className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-16 mt-12">
        {/* Continue Watching & Continue Reading */}
        {(continueWatchingItems.length > 0 || continueReadingItems.length > 0) && (
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
                {continueWatchingItems.length > 0
                  ? t(uiLanguage, 'continueWatching')
                  : t(uiLanguage, 'continueReading')}
              </h2>
              <button
                type="button"
                onClick={() => navigate({ page: 'dashboard' })}
                className="text-sm font-medium text-[#7C3AED] dark:text-[#A78BFA] hover:underline cursor-pointer"
              >
                Open Library
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {continueWatchingItems.map(({ entry, anime, ep }) => {
                const pct = Math.min(
                  100,
                  Math.round((entry.progressSeconds / entry.durationSeconds) * 100)
                );
                return (
                  <button
                    key={entry.episodeId}
                    type="button"
                    onClick={() => navigate({ page: 'watch', animeId: anime.id, episodeId: ep.id })}
                    className="group text-left rounded-2xl overflow-hidden bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
                  >
                    <div className="relative aspect-video overflow-hidden">
                      <MediaImage
                        src={ep.thumbnail}
                        alt={anime.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white font-mono tabular-nums">
                        <span>Ep {ep.number}</span>
                        <span>{formatTime(entry.progressSeconds)} watched</span>
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                        <div className="h-full bg-[#8B5CF6]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="p-3.5">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {uiLanguage === 'hi' ? anime.titleHi : anime.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-1 truncate">
                        {uiLanguage === 'hi' ? ep.titleHi : ep.title}
                      </p>
                    </div>
                  </button>
                );
              })}

              {continueReadingItems.map(({ entry, manga }) => {
                const pct = Math.min(100, Math.round((entry.currentPage / entry.totalPages) * 100));
                return (
                  <button
                    key={entry.mangaId}
                    type="button"
                    onClick={() =>
                      navigate({ page: 'read', mangaId: manga.id, chapterId: entry.chapterId })
                    }
                    className="group text-left rounded-2xl overflow-hidden bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#06B6D4]/50 transition-colors cursor-pointer"
                  >
                    <div className="relative aspect-video overflow-hidden">
                      <MediaImage
                        src={manga.coverImage}
                        alt={manga.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white font-mono tabular-nums">
                        <span>Ch {entry.chapterNumber}</span>
                        <span>
                          Pg {entry.currentPage}/{entry.totalPages}
                        </span>
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                        <div className="h-full bg-[#06B6D4]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="p-3.5">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {uiLanguage === 'hi' ? manga.titleHi : manga.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-1">
                        {t(uiLanguage, 'resumeReading')}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* B. Trending Anime (Horizontal Carousel with Numbered Rank Overlay) */}
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
                {t(uiLanguage, 'trendingAnime')}
              </h2>
              <p className="text-sm text-slate-500 dark:text-[#9CA3AF] mt-1">
                Top-watched Hindi dub, English dub, and subtitled anime right now
              </p>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => navigate({ page: 'anime', presetLanguage: 'Hindi' })}
                className="text-xs sm:text-sm font-medium text-[#0891B2] dark:text-[#06B6D4] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Hindi Dubs
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'anime' })}
                className="text-xs sm:text-sm font-medium text-[#7C3AED] dark:text-[#A78BFA] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t(uiLanguage, 'exploreAll')}
              </button>
            </div>
          </div>

          <div className="flex gap-5 overflow-x-auto pb-3 rail-scroll snap-x">
            {trendingAnime.map((anime, index) => (
              <article
                key={anime.id}
                onClick={() => navigate({ page: 'anime-detail', animeId: anime.id })}
                className="group w-[220px] sm:w-[240px] shrink-0 snap-start rounded-2xl overflow-hidden bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
              >
                <div className="relative aspect-[3/4] overflow-hidden">
                  <MediaImage
                    src={anime.posterImage}
                    alt={anime.title}
                    fallbackGradient={anime.accentGradient}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25" />
                  <span className="absolute top-3 left-3 font-mono tabular-nums text-xs font-bold text-white bg-black/65 px-2 py-0.5 rounded-md backdrop-blur-sm">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white">
                    <span className="font-mono tabular-nums font-semibold inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {anime.rating.toFixed(1)}
                    </span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {anime.totalEpisodes} {anime.totalEpisodes === 1 ? 'Film' : 'Eps'}
                    </span>
                  </div>
                </div>
                <div className="p-4 space-y-1.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1 group-hover:text-[#8B5CF6] transition-colors">
                    {uiLanguage === 'hi' ? anime.titleHi : anime.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#9CA3AF] truncate">
                    {anime.releaseYear} · {anime.genres.slice(0, 2).join(' · ')}
                  </p>
                  <p className="text-xs text-[#0891B2] dark:text-[#06B6D4] truncate">
                    {anime.availableAudio.join(' / ')}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* C. Latest Episodes (with All / Hindi / English / Japanese instant switcher) + Top Charts Today/Week/Month Sidebar */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 8 cols: Latest Episodes with instant Sub/Dub/Hindi filter */}
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
                  {t(uiLanguage, 'latestEpisodes')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5">
                  Filter newly released episodes instantly by Hindi Dub, English Dub, or Japanese Sub
                </p>
              </div>

              <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-[#111522] border border-slate-200 dark:border-white/10">
                {(
                  [
                    ['All', 'All'],
                    ['Hindi', 'Hindi Dub'],
                    ['English', 'Eng Dub'],
                    ['Japanese', 'Sub'],
                  ] as const
                ).map(([lang, label]) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setEpisodeLangFilter(lang)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      episodeLangFilter === lang
                        ? 'bg-white dark:bg-[#8B5CF6] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-[#9CA3AF]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {latestEpisodes.map(({ anime, ep }) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => navigate({ page: 'watch', animeId: anime.id, episodeId: ep.id })}
                  className="group flex items-center gap-3.5 p-3 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#8B5CF6]/50 text-left transition-colors cursor-pointer"
                >
                  <div className="relative w-32 aspect-video rounded-xl overflow-hidden shrink-0">
                    <MediaImage
                      src={ep.thumbnail}
                      alt={ep.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Play className="w-6 h-6 text-white fill-white" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-mono tabular-nums text-[#7C3AED] dark:text-[#A78BFA]">
                      EP {String(ep.number).padStart(2, '0')} · {ep.releaseDate}
                    </p>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {uiLanguage === 'hi' ? anime.titleHi : anime.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-[#9CA3AF] truncate">
                      {uiLanguage === 'hi' ? ep.titleHi : ep.title}
                    </p>
                    <p className="text-[11px] text-[#0891B2] dark:text-[#06B6D4] truncate">
                      {ep.availableAudio.join(' · ')}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {/* Recently Added Strip beneath Latest Episodes */}
            <div className="pt-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white">
                  {t(uiLanguage, 'recentlyAdded')}
                </h3>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'anime' })}
                  className="text-xs font-medium text-[#7C3AED] dark:text-[#A78BFA] hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {recentlyAddedAnime.slice(0, 2).map((anime) => (
                  <article
                    key={anime.id}
                    onClick={() => navigate({ page: 'anime-detail', animeId: anime.id })}
                    className="group flex gap-3.5 p-3 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
                  >
                    <div className="w-16 h-22 rounded-xl overflow-hidden shrink-0">
                      <MediaImage src={anime.posterImage} alt={anime.title} />
                    </div>
                    <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                      <div>
                        <p className="text-xs text-[#0891B2] dark:text-[#06B6D4] font-medium">
                          {anime.season} {anime.releaseYear} · {anime.contentType}
                        </p>
                        <h4 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {uiLanguage === 'hi' ? anime.titleHi : anime.title}
                        </h4>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-[#9CA3AF] truncate">
                        {anime.availableAudio.join(' · ')}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>

          {/* Right 4 cols: Top Anime Sidebar with Today / Week / Month Switcher */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
                {t(uiLanguage, 'popularAnime')}
              </h2>
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-[#111522] border border-slate-200 dark:border-white/10">
                {(['today', 'week', 'month'] as const).map((period) => (
                  <button
                    key={period}
                    type="button"
                    onClick={() => setChartPeriod(period)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                      chartPeriod === period
                        ? 'bg-white dark:bg-[#8B5CF6] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-[#9CA3AF]'
                    }`}
                  >
                    {period}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 divide-y divide-slate-100 dark:divide-white/6 overflow-hidden">
              {topChartAnime.slice(0, 6).map((anime, idx) => (
                <button
                  key={anime.id}
                  type="button"
                  onClick={() => navigate({ page: 'anime-detail', animeId: anime.id })}
                  className="w-full flex items-center gap-3.5 px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-white/4 text-left transition-colors cursor-pointer"
                >
                  <span
                    className={`w-7 text-right font-mono tabular-nums text-lg font-bold shrink-0 ${
                      idx < 3 ? 'text-[#8B5CF6]' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="w-11 h-14 rounded-lg overflow-hidden shrink-0">
                    <MediaImage src={anime.posterImage} alt={anime.title} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {uiLanguage === 'hi' ? anime.titleHi : anime.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5 truncate">
                      {anime.totalEpisodes} Eps · {anime.availableAudio.join('/')}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-amber-500 dark:text-amber-300 shrink-0">
                    ★ {anime.rating.toFixed(1)}
                  </span>
                </button>
              ))}
            </div>
          </aside>
        </section>

        {/* D. Smart Recommendations */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
                {t(uiLanguage, 'smartRecommendations')}
              </h2>
              <p className="text-sm text-slate-500 dark:text-[#9CA3AF] mt-1">
                Tailored to your {preferredAudio} audio preference and {favoriteGenres.slice(0, 3).join(', ')} tastes
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'dashboard', tab: 'settings' })}
              className="text-sm font-medium text-[#7C3AED] dark:text-[#A78BFA] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tune Preferences
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recommendedAnime.map(({ item, reason }) => (
              <article
                key={item.id}
                onClick={() => navigate({ page: 'anime-detail', animeId: item.id })}
                className="group rounded-2xl overflow-hidden bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
              >
                <div className="relative aspect-video overflow-hidden">
                  <MediaImage
                    src={item.bannerImage}
                    alt={item.title}
                    fallbackGradient={item.accentGradient}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <span className="absolute bottom-2.5 left-3 text-xs font-medium text-[#67E8F9]">
                    {reason}
                  </span>
                </div>
                <div className="p-4">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                    {uiLanguage === 'hi' ? item.titleHi : item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-[#9CA3AF] truncate">
                    {item.studio} · {item.releaseYear} · {item.availableAudio.join(', ')}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* E. Popular Manga with Reading Progress */}
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
                {t(uiLanguage, 'popularManga')}
              </h2>
              <p className="text-sm text-slate-500 dark:text-[#9CA3AF] mt-1">
                Read licensed manga chapters in English and Hindi with automatic bookmark & page sync
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'manga' })}
              className="text-sm font-medium text-[#0891B2] dark:text-[#06B6D4] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manga Library
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
            {popularManga.map((manga) => {
              const progress = readingHistory[manga.id];
              const pct = progress
                ? Math.min(100, Math.round((progress.currentPage / Math.max(1, progress.totalPages)) * 100))
                : 0;
              return (
                <article
                  key={manga.id}
                  onClick={() => navigate({ page: 'manga-detail', mangaId: manga.id })}
                  className="group rounded-2xl overflow-hidden bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#06B6D4]/60 transition-colors cursor-pointer flex flex-col"
                >
                  <div className="relative aspect-[3/4] overflow-hidden">
                    <MediaImage
                      src={manga.coverImage}
                      alt={manga.title}
                      fallbackGradient={manga.accentGradient}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {progress?.bookmarked && (
                      <span
                        aria-label="Bookmarked"
                        className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-[#090B12]/80 text-[#06B6D4] flex items-center justify-center"
                      >
                        <Bookmark className="w-3.5 h-3.5 fill-[#06B6D4]" />
                      </span>
                    )}
                    {progress && (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
                        <div className="h-full bg-[#06B6D4]" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                        {uiLanguage === 'hi' ? manga.titleHi : manga.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5 truncate">
                        {manga.author}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#9CA3AF] font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="w-3 h-3 text-[#06B6D4]" />
                        {progress ? `Ch ${progress.chapterNumber}` : `${manga.chapters.length} Ch`}
                      </span>
                      <span>★ {manga.rating.toFixed(1)}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* F. A–Z Quick Anime Index (Signature AniKoto / Miruro footer directory) */}
        <section className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
              A–Z Anime Directory
            </h2>
            <span className="text-xs text-slate-500 dark:text-[#9CA3AF]">
              Jump straight to any title alphabetically
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {HOME_ALPHABET.map((letter) => (
              <button
                key={letter}
                type="button"
                onClick={() => navigate({ page: 'anime', presetLetter: letter })}
                className="min-w-[34px] h-8 px-2 rounded-lg bg-slate-100 dark:bg-white/6 hover:bg-[#8B5CF6] hover:text-white text-xs font-mono font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                {letter}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Authorized Trailer Preview Modal */}
      {trailerAnime && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setTrailerAnime(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl overflow-hidden bg-[#111522] border border-white/12 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
              <div>
                <h3 className="text-base font-display font-bold text-white">
                  Official Promotional Preview — {trailerAnime.title}
                </h3>
                <p className="text-xs text-[#9CA3AF]">{trailerAnime.trailerTagline}</p>
              </div>
              <button
                type="button"
                onClick={() => setTrailerAnime(null)}
                aria-label="Close trailer"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative aspect-video bg-[#090B12] overflow-hidden">
              {trailerAnime.trailerId ? (
                <iframe
                  title={`${trailerAnime.title} Official Trailer`}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(trailerAnime.trailerId)}?autoplay=1&rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <>
                  <MediaImage
                    src={trailerAnime.bannerImage}
                    alt={trailerAnime.title}
                    className="w-full h-full object-cover scale-105 opacity-75"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#090B12] via-[#090B12]/30 to-transparent flex flex-col items-center justify-center p-6 text-center">
                    <p className="text-xs font-mono text-[#06B6D4] mb-2">
                      {trailerAnime.studio} · {trailerAnime.releaseYear}
                    </p>
                    <h4 className="text-2xl sm:text-3xl font-display font-bold text-white max-w-lg">
                      {uiLanguage === 'hi' ? trailerAnime.titleHi : trailerAnime.title}
                    </h4>
                    <p className="mt-3 text-sm text-slate-200 max-w-xl leading-relaxed">
                      {uiLanguage === 'hi' ? trailerAnime.synopsisHi : trailerAnime.synopsis}
                    </p>
                  </div>
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#0D101B] border-t border-white/10">
              <p className="text-xs text-[#9CA3AF]">
                {trailerAnime.studio} · {trailerAnime.releaseYear} · Audio: {trailerAnime.availableAudio.join(', ')}
              </p>
              <button
                type="button"
                onClick={() => {
                  const target = trailerAnime;
                  setTrailerAnime(null);
                  navigate({
                    page: 'watch',
                    animeId: target.id,
                    episodeId: target.episodes[0]?.id ?? `${target.id}-ep-1`,
                  });
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Launch Full Episode Player</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
