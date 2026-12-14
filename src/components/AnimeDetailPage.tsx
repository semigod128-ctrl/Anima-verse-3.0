import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Film,
  FolderPlus,
  Heart,
  Play,
  Plus,
  Star,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { t } from '../i18n/translations.ts';
import type { WatchlistStatus } from '../types/index.ts';
import { MediaImage } from './MediaImage.tsx';

interface AnimeDetailPageProps {
  animeId: string;
}

export const AnimeDetailPage: React.FC<AnimeDetailPageProps> = ({ animeId }) => {
  const {
    animeCatalog,
    uiLanguage,
    watchlist,
    toggleWatchlist,
    toggleFavorite,
    watchHistory,
    collections,
    toggleItemInCollection,
    ensureAnimeLoaded,
    navigate,
  } = useApp();

  const [collectionMenuOpen, setCollectionMenuOpen] = useState(false);

  const exactAnime = useMemo(
    () => animeCatalog.find((a) => a.id === animeId) ?? null,
    [animeCatalog, animeId]
  );

  useEffect(() => {
    if (!exactAnime && animeId) {
      void ensureAnimeLoaded(animeId);
    }
  }, [exactAnime, animeId, ensureAnimeLoaded]);

  const anime = exactAnime ?? animeCatalog[0];

  const relatedAnime = useMemo(
    () => animeCatalog.filter((a) => anime.relatedIds.includes(a.id)),
    [animeCatalog, anime]
  );

  const wlEntry = watchlist[anime.id];

  // Find latest watched episode for seamless Resume CTA
  const resumeEpisode = useMemo(() => {
    const matching = anime.episodes
      .map((ep) => ({ ep, hist: watchHistory[ep.id] }))
      .filter((x) => Boolean(x.hist))
      .sort((a, b) => (b.hist?.updatedAt ?? 0) - (a.hist?.updatedAt ?? 0));
    return matching[0]?.ep ?? anime.episodes[0];
  }, [anime.episodes, watchHistory]);

  return (
    <div className="pb-20">
      {/* Large Cinematic Banner */}
      <div className="relative h-64 sm:h-80 lg:h-96 overflow-hidden border-b border-slate-200 dark:border-white/8">
        <MediaImage
          src={anime.bannerImage}
          alt={anime.title}
          priority
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#F6F7FB] dark:from-[#090B12] via-[#090B12]/55 to-[#090B12]/30" />
        <div className="absolute top-6 left-4 sm:left-8">
          <button
            type="button"
            onClick={() => navigate({ page: 'anime' })}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-black/55 hover:bg-black/75 text-white text-xs font-medium backdrop-blur-md transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Discovery</span>
          </button>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 -mt-28 sm:-mt-36 relative z-10 space-y-14">
        {/* Main Header Split: Poster + Info */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-3">
            <div className="w-48 sm:w-56 lg:w-full aspect-[3/4] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-[#111522]">
              <MediaImage src={anime.posterImage} alt={anime.title} priority />
            </div>
          </div>

          <div className="lg:col-span-9 space-y-5 pt-2 lg:pt-12">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <span className="font-mono tabular-nums text-amber-500 dark:text-amber-300 font-semibold inline-flex items-center gap-1">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                {anime.rating.toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{anime.contentType}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {anime.season} {anime.releaseYear}
              </span>
              <span aria-hidden="true">·</span>
              <span>{anime.studio}</span>
              <span aria-hidden="true">·</span>
              <span>{anime.contentRating}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{anime.totalEpisodes} Episodes</span>
            </div>

            <div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-extrabold text-slate-900 dark:text-white tracking-tight">
                {uiLanguage === 'hi' ? anime.titleHi : anime.title}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-[#9CA3AF]">
                {anime.nativeTitle} · Also known as: {anime.alternativeTitles.join(', ')}
              </p>
            </div>

            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed max-w-3xl">
              {uiLanguage === 'hi' ? anime.synopsisHi : anime.synopsis}
            </p>

            {/* Unboxed Metadata Details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-slate-200 dark:border-white/10 text-sm">
              <div>
                <span className="text-xs text-slate-500 dark:text-[#9CA3AF] block">Genres</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {anime.genres.join(' · ')}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-[#9CA3AF] block">
                  Available Audio
                </span>
                <span className="font-medium text-[#0891B2] dark:text-[#06B6D4]">
                  {anime.availableAudio.join(', ')}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-[#9CA3AF] block">
                  Available Subtitles
                </span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {anime.availableSubtitles.join(', ')}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              {resumeEpisode && (
                <button
                  type="button"
                  onClick={() =>
                    navigate({ page: 'watch', animeId: anime.id, episodeId: resumeEpisode.id })
                  }
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>
                    {watchHistory[resumeEpisode.id]
                      ? `Resume Episode ${resumeEpisode.number}`
                      : `Watch Episode ${resumeEpisode.number}`}
                  </span>
                </button>
              )}

              {anime.trailerId && resumeEpisode && (
                <button
                  type="button"
                  onClick={() =>
                    navigate({
                      page: 'watch',
                      animeId: anime.id,
                      episodeId: resumeEpisode.id,
                      openTrailer: true,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#111522] text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/8 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Film className="w-4 h-4 text-[#06B6D4]" />
                  <span>Official Trailer</span>
                </button>
              )}

              {/* Watchlist status selector */}
              <div className="inline-flex items-center rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#111522] overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    void toggleWatchlist(anime.id, 'anime', wlEntry?.status ?? 'plan_to_watch')
                  }
                  className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/8 transition-colors cursor-pointer"
                >
                  {wlEntry ? (
                    <Check className="w-4 h-4 text-[#06B6D4]" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  <span>{wlEntry ? t(uiLanguage, 'inWatchlist') : t(uiLanguage, 'addToWatchlist')}</span>
                </button>
                {wlEntry && (
                  <select
                    aria-label="Watchlist status"
                    value={wlEntry.status}
                    onChange={(e) =>
                      void toggleWatchlist(anime.id, 'anime', e.target.value as WatchlistStatus)
                    }
                    className="h-full px-2.5 py-3 text-xs font-medium bg-slate-50 dark:bg-[#090B12] text-slate-700 dark:text-slate-200 border-l border-slate-200 dark:border-white/10 focus:outline-none"
                  >
                    <option value="watching">Watching</option>
                    <option value="plan_to_watch">Plan to Watch</option>
                    <option value="completed">Completed</option>
                    <option value="on_hold">On Hold</option>
                  </select>
                )}
              </div>

              <button
                type="button"
                onClick={() => void toggleFavorite(anime.id, 'anime')}
                className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                  wlEntry?.isFavorite
                    ? 'border-rose-500/50 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                    : 'border-slate-300 dark:border-white/15 bg-white dark:bg-[#111522] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${wlEntry?.isFavorite ? 'fill-current' : ''}`}
                />
                <span>{wlEntry?.isFavorite ? 'Favorited' : 'Favorite'}</span>
              </button>

              {/* Personal Collection Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCollectionMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#111522] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8 text-sm font-medium transition-colors cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4 text-[#06B6D4]" />
                  <span>Collection</span>
                </button>
                {collectionMenuOpen && (
                  <div className="absolute left-0 mt-2 w-60 rounded-xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/10 shadow-xl p-2 z-30 space-y-1">
                    {collections.map((col) => {
                      const included = col.itemIds.includes(anime.id);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => void toggleItemInCollection(col.id, anime.id)}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8 cursor-pointer"
                        >
                          <span className="truncate">{col.name}</span>
                          {included && <Check className="w-3.5 h-3.5 text-[#06B6D4] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  navigate({
                    page: 'watch-together',
                    animeId: anime.id,
                    episodeId: anime.episodes[0]?.id,
                  })
                }
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#06B6D4]/15 hover:bg-[#06B6D4]/25 text-[#0891B2] dark:text-[#22D3EE] text-sm font-medium transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>Watch Together</span>
              </button>
            </div>
          </div>
        </div>

        {/* Season Info & Episodes List */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
                {t(uiLanguage, 'episodes')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5">
                {anime.seasons.map((s) => `${s.title} (${s.year})`).join(' · ')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {anime.episodes.map((ep) => {
              const hist = watchHistory[ep.id];
              const pct = hist
                ? Math.min(100, Math.round((hist.progressSeconds / Math.max(1, hist.durationSeconds)) * 100))
                : 0;
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => navigate({ page: 'watch', animeId: anime.id, episodeId: ep.id })}
                  className="group flex flex-col sm:flex-row gap-4 p-3.5 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#8B5CF6]/55 text-left transition-colors cursor-pointer"
                >
                  <div className="relative w-full sm:w-44 aspect-video rounded-xl overflow-hidden shrink-0">
                    <MediaImage
                      src={ep.thumbnail}
                      alt={ep.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Play className="w-7 h-7 text-white fill-white" />
                    </div>
                    {hist && (
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                        <div className="h-full bg-[#8B5CF6]" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between space-y-2">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
                        <span className="text-[#7C3AED] dark:text-[#A78BFA] font-semibold">
                          Episode {String(ep.number).padStart(2, '0')}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {Math.round(ep.durationSeconds / 60)} min
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-white truncate">
                        {uiLanguage === 'hi' ? ep.titleHi : ep.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 dark:text-[#9CA3AF] line-clamp-2">
                        {ep.synopsis}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#9CA3AF]">
                      <span>{ep.availableAudio.join(' · ')}</span>
                      <span className="font-mono tabular-nums">{ep.releaseDate}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Related Anime */}
        {relatedAnime.length > 0 && (
          <section className="space-y-5">
            <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
              Related Anime
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {relatedAnime.map((rel) => (
                <article
                  key={rel.id}
                  onClick={() => navigate({ page: 'anime-detail', animeId: rel.id })}
                  className="group flex items-center gap-4 p-3 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
                >
                  <div className="w-20 h-24 rounded-xl overflow-hidden shrink-0">
                    <MediaImage src={rel.posterImage} alt={rel.title} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-[#8B5CF6]">
                      {uiLanguage === 'hi' ? rel.titleHi : rel.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-1">
                      {rel.releaseYear} · ★ {rel.rating.toFixed(1)}
                    </p>
                    <p className="text-xs text-[#0891B2] dark:text-[#06B6D4] mt-1 truncate">
                      {rel.availableAudio.join(', ')}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
