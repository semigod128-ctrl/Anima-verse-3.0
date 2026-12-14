import React, { useEffect, useMemo, useState } from 'react';
import { Grid2x2, List, Play, RotateCcw, Search, Shuffle, Star } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { t } from '../i18n/translations.ts';
import type { ContentType, MediaLanguage, SeasonName } from '../types/index.ts';
import { MediaImage } from './MediaImage.tsx';

interface AnimeDiscoveryPageProps {
  presetType?: ContentType;
  presetGenre?: string;
  presetLetter?: string;
  presetLanguage?: MediaLanguage;
}

const ALPHABET = ['All', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];

export const AnimeDiscoveryPage: React.FC<AnimeDiscoveryPageProps> = ({
  presetType,
  presetGenre,
  presetLetter,
  presetLanguage,
}) => {
  const { animeCatalog, genres, uiLanguage, navigate } = useApp();

  const [queryText, setQueryText] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<string>(presetGenre || 'All');
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [selectedSeason, setSelectedSeason] = useState<'All' | SeasonName>('All');
  const [selectedType, setSelectedType] = useState<'All' | ContentType>(presetType || 'All');
  const [selectedLanguage, setSelectedLanguage] = useState<'All' | MediaLanguage>(
    presetLanguage || 'All'
  );
  const [selectedLetter, setSelectedLetter] = useState<string>(presetLetter || 'All');
  const [sortBy, setSortBy] = useState<'popularity' | 'rating' | 'alphabetical' | 'newest'>(
    presetLetter && presetLetter !== 'All' ? 'alphabetical' : 'popularity'
  );
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    if (presetType) setSelectedType(presetType);
  }, [presetType]);

  useEffect(() => {
    if (presetGenre) setSelectedGenre(presetGenre);
  }, [presetGenre]);

  useEffect(() => {
    if (presetLetter) setSelectedLetter(presetLetter);
  }, [presetLetter]);

  useEffect(() => {
    if (presetLanguage) setSelectedLanguage(presetLanguage);
  }, [presetLanguage]);

  const availableYears = useMemo(
    () => Array.from(new Set(animeCatalog.map((a) => a.releaseYear))).sort((a, b) => b - a),
    [animeCatalog]
  );

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const list = animeCatalog.filter((a) => {
      if (a.approvalStatus !== 'approved') return false;
      if (q) {
        const hit =
          a.title.toLowerCase().includes(q) ||
          a.titleHi.toLowerCase().includes(q) ||
          a.nativeTitle.toLowerCase().includes(q) ||
          a.studio.toLowerCase().includes(q) ||
          a.genres.some((g) => g.toLowerCase().includes(q));
        if (!hit) return false;
      }
      if (selectedLetter !== 'All') {
        if (!a.title.toUpperCase().startsWith(selectedLetter)) return false;
      }
      if (selectedGenre !== 'All' && !a.genres.includes(selectedGenre)) return false;
      if (selectedYear !== 'All' && String(a.releaseYear) !== selectedYear) return false;
      if (selectedSeason !== 'All' && a.season !== selectedSeason) return false;
      if (selectedType !== 'All' && a.contentType !== selectedType) return false;
      if (
        selectedLanguage !== 'All' &&
        !a.availableAudio.includes(selectedLanguage) &&
        !a.availableSubtitles.includes(selectedLanguage)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'alphabetical') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'rating') {
      return [...list].sort((a, b) => b.rating - a.rating);
    }
    if (sortBy === 'newest') {
      return [...list].sort(
        (a, b) => b.releaseYear - a.releaseYear || a.popularityRank - b.popularityRank
      );
    }
    return [...list].sort((a, b) => a.popularityRank - b.popularityRank);
  }, [
    animeCatalog,
    queryText,
    selectedLetter,
    selectedGenre,
    selectedYear,
    selectedSeason,
    selectedType,
    selectedLanguage,
    sortBy,
  ]);

  const resetFilters = () => {
    setQueryText('');
    setSelectedGenre('All');
    setSelectedYear('All');
    setSelectedSeason('All');
    setSelectedType('All');
    setSelectedLanguage('All');
    setSelectedLetter('All');
    setSortBy('popularity');
  };

  const openRandomAnime = () => {
    const pool = filtered.length > 0 ? filtered : animeCatalog;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    navigate({ page: 'anime-detail', animeId: pick.id });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 pb-20">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 dark:text-white">
            {selectedType === 'Movie'
              ? 'Licensed Anime Movies'
              : selectedLanguage === 'Hindi'
                ? 'Hindi Dubbed & Subbed Anime'
                : 'Discover Anime'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-[#9CA3AF]">
            Fast Sub, English Dub, and Hindi Dub filtering across licensed series, movies, and OVAs.
          </p>
        </div>

        {/* Random Anime + View Mode Switch */}
        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
            {filtered.length} titles
          </span>

          <button
            type="button"
            onClick={openRandomAnime}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#8B5CF6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#06B6D4]" />
            <span>Random</span>
          </button>

          <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-[#111522] border border-slate-200 dark:border-white/10">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-[#8B5CF6] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-[#9CA3AF]'
              }`}
            >
              <Grid2x2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-[#8B5CF6] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-[#9CA3AF]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Filter by title, studio, or Hindi name..."
              className="w-full h-10 pl-10 pr-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <select
            aria-label="Filter by genre"
            value={selectedGenre}
            onChange={(e) => setSelectedGenre(e.target.value)}
            className="md:col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#8B5CF6]"
          >
            <option value="All">All Genres</option>
            {genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="md:col-span-1 h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#8B5CF6]"
          >
            <option value="All">Year</option>
            {availableYears.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by season"
            value={selectedSeason}
            onChange={(e) => setSelectedSeason(e.target.value as 'All' | SeasonName)}
            className="md:col-span-1 h-10 px-2.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#8B5CF6]"
          >
            <option value="All">Season</option>
            {(['Winter', 'Spring', 'Summer', 'Fall'] as const).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by language"
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value as 'All' | MediaLanguage)}
            className="md:col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#8B5CF6]"
          >
            <option value="All">All Languages</option>
            <option value="Hindi">Hindi Dub / Sub</option>
            <option value="English">English Dub / Sub</option>
            <option value="Japanese">Japanese Sub</option>
          </select>

          <select
            aria-label="Sort anime"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'popularity' | 'rating' | 'alphabetical' | 'newest')
            }
            className="md:col-span-2 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#8B5CF6]"
          >
            <option value="popularity">Sort: Popularity</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="newest">Sort: Release Year</option>
            <option value="alphabetical">Sort: Alphabetical A–Z</option>
          </select>
        </div>

        {/* Sub/Dub Quick Tabs & Content Type Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#090B12] border border-slate-200 dark:border-white/8">
              {(
                [
                  ['All', 'All Formats'],
                  ['TV Series', 'Series'],
                  ['Movie', 'Movies'],
                  ['OVA', 'OVA'],
                ] as const
              ).map(([type, label]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedType(type)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedType === type
                      ? 'bg-[#8B5CF6] text-white'
                      : 'text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#090B12] border border-slate-200 dark:border-white/8">
              {(
                [
                  ['All', 'All Audio'],
                  ['Hindi', 'Hindi Dub'],
                  ['English', 'English Dub'],
                  ['Japanese', 'JP Sub'],
                ] as const
              ).map(([lang, label]) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setSelectedLanguage(lang)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedLanguage === lang
                      ? 'bg-[#06B6D4] text-[#090B12] font-semibold'
                      : 'text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-[#9CA3AF] hover:text-[#8B5CF6] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t(uiLanguage, 'resetFilters')}</span>
          </button>
        </div>

        {/* A–Z Alphabetical Index Bar */}
        <div className="pt-3 border-t border-slate-200 dark:border-white/8 flex items-center gap-1 overflow-x-auto rail-scroll pb-1">
          {ALPHABET.map((letter) => (
            <button
              key={letter}
              type="button"
              onClick={() => setSelectedLetter(letter)}
              className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-mono font-medium transition-colors shrink-0 cursor-pointer ${
                selectedLetter === letter
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-slate-600 dark:text-[#9CA3AF] hover:bg-slate-100 dark:hover:bg-white/8 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {letter}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid or List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 py-16 px-6 text-center">
          <p className="text-lg font-display font-semibold text-slate-900 dark:text-white">
            {t(uiLanguage, 'noResults')}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-medium transition-colors cursor-pointer"
          >
            {t(uiLanguage, 'resetFilters')}
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {filtered.map((anime) => (
            <article
              key={anime.id}
              onClick={() => navigate({ page: 'anime-detail', animeId: anime.id })}
              className="group rounded-2xl overflow-hidden bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer flex flex-col"
            >
              <div className="relative aspect-[3/4] overflow-hidden">
                <MediaImage
                  src={anime.posterImage}
                  alt={anime.title}
                  fallbackGradient={anime.accentGradient}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {anime.rating.toFixed(1)}
                  </span>
                  <span>
                    {anime.totalEpisodes} {anime.totalEpisodes === 1 ? 'Film' : 'Eps'} ·{' '}
                    {anime.releaseYear}
                  </span>
                </div>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white line-clamp-1 group-hover:text-[#8B5CF6] transition-colors">
                    {uiLanguage === 'hi' ? anime.titleHi : anime.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-[#9CA3AF] truncate">
                    {anime.contentType} · {anime.genres.slice(0, 2).join(' · ')}
                  </p>
                </div>
                <p className="text-xs text-[#0891B2] dark:text-[#06B6D4] truncate">
                  {anime.availableAudio.includes('Hindi') ? 'Hindi Dub · ' : ''}
                  {anime.availableAudio.includes('English') ? 'Eng Dub · ' : ''}
                  Sub
                </p>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((anime) => (
            <article
              key={anime.id}
              onClick={() => navigate({ page: 'anime-detail', animeId: anime.id })}
              className="group flex flex-col sm:flex-row gap-5 p-4 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
            >
              <div className="w-full sm:w-32 aspect-[16/9] sm:aspect-[3/4] rounded-xl overflow-hidden shrink-0">
                <MediaImage
                  src={anime.posterImage}
                  alt={anime.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="flex-1 min-w-0 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#9CA3AF]">
                    <span className="font-mono tabular-nums text-amber-500 dark:text-amber-300 font-semibold">
                      ★ {anime.rating.toFixed(1)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{anime.contentType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {anime.season} {anime.releaseYear}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{anime.studio}</span>
                  </div>
                  <h3 className="mt-1.5 text-lg font-display font-bold text-slate-900 dark:text-white group-hover:text-[#8B5CF6] transition-colors">
                    {uiLanguage === 'hi' ? anime.titleHi : anime.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-[#9CA3AF] line-clamp-2">
                    {uiLanguage === 'hi' ? anime.synopsisHi : anime.synopsis}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#0891B2] dark:text-[#06B6D4]">
                    {anime.genres.join(' / ')} — Audio: {anime.availableAudio.join(', ')}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate({
                        page: 'watch',
                        animeId: anime.id,
                        episodeId: anime.episodes[0]?.id ?? `${anime.id}-ep-1`,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>{t(uiLanguage, 'watchNow')}</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
