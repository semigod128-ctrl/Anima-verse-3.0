import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bookmark, BookOpen, Check, FolderPlus, Search, Star } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { t } from '../i18n/translations.ts';
import { MediaImage } from './MediaImage.tsx';

export const MangaLibraryPage: React.FC<{ presetGenre?: string }> = ({ presetGenre }) => {
  const { mangaCatalog, genres, uiLanguage, readingHistory, toggleMangaBookmark, navigate } = useApp();
  const [searchText, setSearchText] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<string>(presetGenre || 'All');
  const [activeTab, setActiveTab] = useState<'all' | 'popular' | 'updated' | 'bookmarked'>('all');

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return mangaCatalog.filter((m) => {
      if (q) {
        const hit =
          m.title.toLowerCase().includes(q) ||
          m.titleHi.toLowerCase().includes(q) ||
          m.author.toLowerCase().includes(q) ||
          m.genres.some((g) => g.toLowerCase().includes(q));
        if (!hit) return false;
      }
      if (selectedGenre !== 'All' && !m.genres.includes(selectedGenre)) return false;
      if (activeTab === 'popular' && !m.isPopular) return false;
      if (activeTab === 'updated' && !m.isRecentlyUpdated) return false;
      if (activeTab === 'bookmarked' && !readingHistory[m.id]?.bookmarked) return false;
      return true;
    });
  }, [mangaCatalog, searchText, selectedGenre, activeTab, readingHistory]);

  const latestChapters = useMemo(() => {
    return mangaCatalog
      .map((m) => ({ manga: m, chapter: m.chapters[m.chapters.length - 1] }))
      .filter((x) => Boolean(x.chapter))
      .slice(0, 6);
  }, [mangaCatalog]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 dark:text-white">
            Licensed Manga Library
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-[#9CA3AF]">
            Read tankobon volumes and weekly simulpub chapters in English and Hindi with auto-saved page progress.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-[#111522] border border-slate-200 dark:border-white/10 self-start">
          {(
            [
              ['all', 'All Manga'],
              ['popular', 'Popular'],
              ['updated', 'Recently Updated'],
              ['bookmarked', 'Bookmarks'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === key
                  ? 'bg-white dark:bg-[#06B6D4] text-slate-900 dark:text-[#090B12] shadow-sm'
                  : 'text-slate-600 dark:text-[#9CA3AF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Search & Genre Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search manga by title, author, or genre..."
            className="w-full h-11 pl-10 pr-4 rounded-xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#06B6D4]"
          />
        </div>
        <select
          aria-label="Filter manga by genre"
          value={selectedGenre}
          onChange={(e) => setSelectedGenre(e.target.value)}
          className="h-11 px-4 rounded-xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/10 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#06B6D4]"
        >
          <option value="All">All Genres</option>
          {genres.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      {/* Manga Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 py-16 text-center">
          <p className="text-base font-medium text-slate-900 dark:text-white">
            {t(uiLanguage, 'noResults')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
          {filtered.map((manga) => {
            const hist = readingHistory[manga.id];
            const pct = hist ? Math.round((hist.currentPage / Math.max(1, hist.totalPages)) * 100) : 0;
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
                  <button
                    type="button"
                    aria-label="Bookmark manga"
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleMangaBookmark(manga.id);
                    }}
                    className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-lg flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer ${
                      hist?.bookmarked
                        ? 'bg-[#06B6D4] text-[#090B12]'
                        : 'bg-black/55 text-white hover:bg-black/80'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${hist?.bookmarked ? 'fill-current' : ''}`} />
                  </button>
                  {hist && (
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
                      {manga.author} · {manga.status}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
                    <span>{hist ? `Ch ${hist.chapterNumber}` : `${manga.chapters.length} Ch`}</span>
                    <span className="text-amber-500 dark:text-amber-300">★ {manga.rating.toFixed(1)}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* New Chapters Feed */}
      <section className="space-y-4">
        <h2 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
          New Chapters
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {latestChapters.map(({ manga, chapter }) => (
            <button
              key={chapter.id}
              type="button"
              onClick={() => navigate({ page: 'read', mangaId: manga.id, chapterId: chapter.id })}
              className="flex items-center gap-4 p-3.5 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 hover:border-[#06B6D4]/55 text-left transition-colors cursor-pointer"
            >
              <div className="w-14 h-20 rounded-xl overflow-hidden shrink-0">
                <MediaImage src={manga.coverImage} alt={manga.title} />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-mono tabular-nums text-[#0891B2] dark:text-[#06B6D4]">
                  Chapter {chapter.number} · {chapter.releaseDate}
                </p>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {uiLanguage === 'hi' ? manga.titleHi : manga.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-[#9CA3AF] truncate">
                  {uiLanguage === 'hi' ? chapter.titleHi : chapter.title} · {chapter.availableLanguages.join(' / ')}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export const MangaDetailPage: React.FC<{ mangaId: string }> = ({ mangaId }) => {
  const {
    mangaCatalog,
    uiLanguage,
    readingHistory,
    toggleMangaBookmark,
    collections,
    toggleItemInCollection,
    ensureMangaLoaded,
    navigate,
  } = useApp();

  const [colOpen, setColOpen] = useState(false);

  const exactManga = useMemo(
    () => mangaCatalog.find((m) => m.id === mangaId) ?? null,
    [mangaCatalog, mangaId]
  );

  useEffect(() => {
    if (!exactManga && mangaId) {
      void ensureMangaLoaded(mangaId);
    }
  }, [exactManga, mangaId, ensureMangaLoaded]);

  const manga = exactManga ?? mangaCatalog[0];

  const progress = readingHistory[manga.id];
  const resumeChapterId = progress?.chapterId ?? manga.chapters[0]?.id;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20 space-y-10">
      <button
        type="button"
        onClick={() => navigate({ page: 'manga' })}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Manga Library</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-3">
          <div className="w-52 lg:w-full aspect-[3/4] rounded-2xl overflow-hidden border border-slate-200 dark:border-white/12 shadow-xl">
            <MediaImage src={manga.coverImage} alt={manga.title} priority />
          </div>
        </div>

        <div className="lg:col-span-9 space-y-5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-slate-500 dark:text-[#9CA3AF]">
            <span className="font-mono tabular-nums text-amber-500 dark:text-amber-300 font-semibold inline-flex items-center gap-1">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              {manga.rating.toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{manga.status}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{manga.releaseYear}</span>
            <span aria-hidden="true">·</span>
            <span>By {manga.author}</span>
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-slate-900 dark:text-white">
              {uiLanguage === 'hi' ? manga.titleHi : manga.title}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#9CA3AF]">
              {manga.nativeTitle} · Genres: {manga.genres.join(' · ')}
            </p>
          </div>

          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed max-w-3xl">
            {uiLanguage === 'hi' ? manga.synopsisHi : manga.synopsis}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {resumeChapterId && (
              <button
                type="button"
                onClick={() =>
                  navigate({ page: 'read', mangaId: manga.id, chapterId: resumeChapterId })
                }
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#06B6D4] hover:bg-[#0891B2] text-[#090B12] font-semibold text-sm transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  {progress
                    ? `${t(uiLanguage, 'resumeReading')} (Ch ${progress.chapterNumber}, Pg ${progress.currentPage})`
                    : t(uiLanguage, 'startReading')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void toggleMangaBookmark(manga.id)}
              className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                progress?.bookmarked
                  ? 'border-[#06B6D4] bg-[#06B6D4]/15 text-[#0891B2] dark:text-[#67E8F9]'
                  : 'border-slate-300 dark:border-white/15 bg-white dark:bg-[#111522] text-slate-700 dark:text-slate-200'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${progress?.bookmarked ? 'fill-current' : ''}`} />
              <span>{progress?.bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setColOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#111522] text-slate-700 dark:text-slate-200 text-sm font-medium cursor-pointer"
              >
                <FolderPlus className="w-4 h-4 text-[#8B5CF6]" />
                <span>Add to Collection</span>
              </button>
              {colOpen && (
                <div className="absolute left-0 mt-2 w-56 rounded-xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/10 shadow-xl p-2 z-30 space-y-1">
                  {collections.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => void toggleItemInCollection(c.id, manga.id)}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8 cursor-pointer"
                    >
                      <span className="truncate">{c.name}</span>
                      {c.itemIds.includes(manga.id) && <Check className="w-3.5 h-3.5 text-[#06B6D4]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Chapters List */}
          <div className="pt-6 space-y-3">
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              {t(uiLanguage, 'chapters')} ({manga.chapters.length})
            </h2>
            <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 divide-y divide-slate-100 dark:divide-white/6 overflow-hidden">
              {manga.chapters.map((ch) => {
                const isCurrent = progress?.chapterId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => navigate({ page: 'read', mangaId: manga.id, chapterId: ch.id })}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50 dark:hover:bg-white/5 text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Chapter {ch.number}: {uiLanguage === 'hi' ? ch.titleHi : ch.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-0.5">
                        {ch.pageCount} pages · {ch.availableLanguages.join(' / ')} · Released {ch.releaseDate}
                      </p>
                    </div>
                    <span className="text-xs font-mono text-[#0891B2] dark:text-[#06B6D4] whitespace-nowrap shrink-0">
                      {isCurrent ? `Resume Pg ${progress.currentPage}` : 'Read'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
