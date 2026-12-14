import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Columns2,
  Maximize,
  Minimize,
  Rows3,
  Square,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { MangaPage, ReaderDirection, ReaderMode, ReaderTheme } from '../types/index.ts';
import { MediaImage } from './MediaImage.tsx';

interface MangaReaderPageProps {
  mangaId: string;
  chapterId: string;
}

const PageRenderer: React.FC<{
  page: MangaPage;
  lang: 'en' | 'hi';
  mangaTitle: string;
  chapterNumber: number;
}> = ({ page, lang, mangaTitle, chapterNumber }) => {
  return (
    <div className="w-full aspect-[3/4] rounded-xl overflow-hidden border border-black/15 dark:border-white/12 bg-[#FAF8F2] text-slate-900 shadow-2xl flex flex-col justify-between p-4 sm:p-5 select-none">
      {/* Page Top Header */}
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 border-b border-slate-300/70 pb-2">
        <span className="truncate max-w-[65%]">{mangaTitle}</span>
        <span>
          CH.{String(chapterNumber).padStart(2, '0')} · P.{String(page.pageNumber).padStart(2, '0')}
        </span>
      </div>

      {/* Manga Panels */}
      <div className="flex-1 py-3 flex flex-col gap-3 min-h-0">
        {page.coverImage ? (
          <div className="relative flex-1 rounded-lg overflow-hidden border-2 border-slate-900">
            <MediaImage src={page.coverImage} alt={mangaTitle} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25 flex flex-col justify-between p-4">
              {page.panels[0]?.sfx && (
                <span className="self-end font-display font-extrabold italic tracking-widest text-lg text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  {page.panels[0].sfx}
                </span>
              )}
              <div className="bg-white/95 text-slate-900 rounded-xl p-3.5 border-2 border-slate-900 max-w-sm shadow-lg">
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                  {page.panels[0]?.speaker}
                </p>
                <p className="mt-1 text-sm font-semibold leading-snug">
                  {lang === 'hi' ? page.panels[0]?.dialogueHi : page.panels[0]?.dialogueEn}
                </p>
              </div>
            </div>
          </div>
        ) : (
          page.panels.map((panel, idx) => (
            <div
              key={panel.id}
              className={`relative flex-1 rounded-lg border-2 border-slate-900 overflow-hidden bg-gradient-to-br ${panel.artTint} p-4 flex flex-col justify-between`}
            >
              {/* Stylized halftone speedlines SVG */}
              <svg
                aria-hidden="true"
                className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
                viewBox="0 0 400 240"
                preserveAspectRatio="none"
              >
                <defs>
                  <pattern
                    id={`dots-${panel.id}`}
                    x="0"
                    y="0"
                    width="8"
                    height="8"
                    patternUnits="userSpaceOnUse"
                  >
                    <circle cx="2" cy="2" r="1.2" fill="#FFFFFF" />
                  </pattern>
                </defs>
                <rect width="400" height="240" fill={`url(#dots-${panel.id})`} />
                <line x1="0" y1={idx % 2 === 0 ? 30 : 210} x2="400" y2="120" stroke="#8B5CF6" strokeWidth="1.5" />
                <line x1="0" y1={idx % 2 === 0 ? 70 : 180} x2="400" y2="95" stroke="#06B6D4" strokeWidth="1" />
              </svg>

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-slate-300/90 bg-black/45 px-2 py-0.5 rounded">
                  {panel.sceneLabel}
                </span>
                {panel.sfx && (
                  <span className="font-display font-extrabold italic text-base sm:text-lg text-[#67E8F9] tracking-wider">
                    {panel.sfx}
                  </span>
                )}
              </div>

              <div
                className={`relative z-10 max-w-[85%] bg-white text-slate-900 border-2 border-slate-900 rounded-2xl px-4 py-3 shadow-md ${
                  idx % 2 === 1 ? 'self-end' : 'self-start'
                }`}
              >
                <p className="text-[10px] font-mono font-semibold text-slate-500">
                  {panel.speaker}
                </p>
                <p className="mt-0.5 text-sm font-semibold leading-snug">
                  {lang === 'hi' ? panel.dialogueHi : panel.dialogueEn}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="text-center text-[11px] font-mono text-slate-400">
        — {page.pageNumber} —
      </div>
    </div>
  );
};

export const MangaReaderPage: React.FC<MangaReaderPageProps> = ({ mangaId, chapterId }) => {
  const {
    mangaCatalog,
    uiLanguage,
    readingHistory,
    saveReadingProgress,
    toggleMangaBookmark,
    navigate,
  } = useApp();

  const manga = useMemo(
    () => mangaCatalog.find((m) => m.id === mangaId) ?? mangaCatalog[0],
    [mangaCatalog, mangaId]
  );

  const chapterIndex = useMemo(() => {
    const idx = manga.chapters.findIndex((c) => c.id === chapterId);
    return idx >= 0 ? idx : 0;
  }, [manga.chapters, chapterId]);

  const chapter = manga.chapters[chapterIndex] ?? manga.chapters[0];
  const prevChapter = chapterIndex > 0 ? manga.chapters[chapterIndex - 1] : null;
  const nextChapter =
    chapterIndex < manga.chapters.length - 1 ? manga.chapters[chapterIndex + 1] : null;

  const saved = readingHistory[manga.id];
  const [pageIdx, setPageIdx] = useState<number>(() =>
    saved && saved.chapterId === chapter.id
      ? Math.max(0, Math.min(chapter.pages.length - 1, saved.currentPage - 1))
      : 0
  );
  const [readerMode, setReaderMode] = useState<ReaderMode>('single');
  const [direction, setDirection] = useState<ReaderDirection>('rtl');
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>('midnight');
  const [textLang, setTextLang] = useState<'en' | 'hi'>(uiLanguage);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const readerRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const existing = readingHistory[manga.id];
    if (existing && existing.chapterId === chapter.id) {
      setPageIdx(Math.max(0, Math.min(chapter.pages.length - 1, existing.currentPage - 1)));
    } else {
      setPageIdx(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id]);

  // Persist reading progress automatically on page change
  useEffect(() => {
    void saveReadingProgress({
      mangaId: manga.id,
      chapterId: chapter.id,
      chapterNumber: chapter.number,
      currentPage: pageIdx + 1,
      totalPages: chapter.pages.length,
      bookmarked: readingHistory[manga.id]?.bookmarked ?? false,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manga.id, chapter.id, chapter.number, pageIdx, chapter.pages.length]);

  const stepSize = readerMode === 'double' ? 2 : 1;

  const goNext = useCallback(() => {
    if (pageIdx + stepSize < chapter.pages.length) {
      setPageIdx((p) => p + stepSize);
    } else if (nextChapter) {
      navigate({ page: 'read', mangaId: manga.id, chapterId: nextChapter.id });
    }
  }, [pageIdx, stepSize, chapter.pages.length, nextChapter, manga.id, navigate]);

  const goPrev = useCallback(() => {
    if (pageIdx - stepSize >= 0) {
      setPageIdx((p) => Math.max(0, p - stepSize));
    } else if (prevChapter) {
      navigate({ page: 'read', mangaId: manga.id, chapterId: prevChapter.id });
    }
  }, [pageIdx, stepSize, prevChapter, manga.id, navigate]);

  // Keyboard arrow navigation respecting RTL/LTR reading direction
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        if (direction === 'rtl') goPrev();
        else goNext();
      } else if (e.key === 'ArrowLeft') {
        if (direction === 'rtl') goNext();
        else goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [direction, goNext, goPrev]);

  const toggleFullscreen = () => {
    const el = readerRootRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      void document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const bgClasses: Record<ReaderTheme, string> = {
    midnight: 'bg-[#090B12] text-white',
    sepia: 'bg-[#F3E9D7] text-slate-900',
    paper: 'bg-white text-slate-900',
  };

  const displayedPages = useMemo(() => {
    if (readerMode === 'vertical') return chapter.pages;
    if (readerMode === 'double') {
      const pair = chapter.pages.slice(pageIdx, pageIdx + 2);
      return direction === 'rtl' ? [...pair].reverse() : pair;
    }
    return [chapter.pages[pageIdx] ?? chapter.pages[0]];
  }, [readerMode, chapter.pages, pageIdx, direction]);

  return (
    <div ref={readerRootRef} className={`min-h-[calc(100vh-64px)] ${bgClasses[readerTheme]} transition-colors`}>
      {/* Reader Control Bar */}
      <div className="sticky top-16 z-30 border-b border-black/10 dark:border-white/10 bg-inherit/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate({ page: 'manga-detail', mangaId: manga.id })}
              className="p-2 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Back to manga details"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-display font-bold truncate">
                {textLang === 'hi' ? manga.titleHi : manga.title}
              </p>
              <select
                aria-label="Select chapter"
                value={chapter.id}
                onChange={(e) => navigate({ page: 'read', mangaId: manga.id, chapterId: e.target.value })}
                className="text-xs bg-transparent font-medium opacity-80 focus:outline-none cursor-pointer"
              >
                {manga.chapters.map((ch) => (
                  <option key={ch.id} value={ch.id} className="text-slate-900">
                    Ch {ch.number}: {textLang === 'hi' ? ch.titleHi : ch.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language Toggle */}
            <div className="inline-flex rounded-lg border border-current/15 overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setTextLang('en')}
                className={`px-2.5 py-1.5 font-medium cursor-pointer ${
                  textLang === 'en' ? 'bg-[#8B5CF6] text-white' : 'opacity-75'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setTextLang('hi')}
                className={`px-2.5 py-1.5 font-medium cursor-pointer ${
                  textLang === 'hi' ? 'bg-[#8B5CF6] text-white' : 'opacity-75'
                }`}
              >
                हिन्दी
              </button>
            </div>

            {/* Layout Mode */}
            <div className="inline-flex rounded-lg border border-current/15 overflow-hidden">
              {(
                [
                  ['single', Square, 'Single page'],
                  ['double', Columns2, 'Double page'],
                  ['vertical', Rows3, 'Vertical scroll'],
                ] as const
              ).map(([mode, Icon, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setReaderMode(mode)}
                  aria-label={label}
                  className={`p-2 cursor-pointer ${
                    readerMode === mode ? 'bg-[#06B6D4] text-[#090B12]' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>

            {/* Direction */}
            <button
              type="button"
              onClick={() => setDirection((d) => (d === 'rtl' ? 'ltr' : 'rtl'))}
              className="px-2.5 py-1.5 rounded-lg border border-current/15 text-xs font-mono cursor-pointer"
            >
              {direction.toUpperCase()}
            </button>

            {/* Reader Background */}
            <select
              aria-label="Reader background"
              value={readerTheme}
              onChange={(e) => setReaderTheme(e.target.value as ReaderTheme)}
              className="px-2.5 py-1.5 rounded-lg border border-current/15 bg-transparent text-xs font-medium cursor-pointer"
            >
              <option value="midnight" className="text-slate-900">Midnight</option>
              <option value="sepia" className="text-slate-900">Sepia</option>
              <option value="paper" className="text-slate-900">Paper White</option>
            </select>

            <button
              type="button"
              onClick={() => void toggleMangaBookmark(manga.id)}
              aria-label="Bookmark manga"
              className={`p-2 rounded-lg border border-current/15 cursor-pointer ${
                saved?.bookmarked ? 'bg-[#06B6D4] text-[#090B12] border-[#06B6D4]' : ''
              }`}
            >
              <Bookmark className={`w-4 h-4 ${saved?.bookmarked ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Toggle fullscreen reading"
              className="p-2 rounded-lg border border-current/15 cursor-pointer"
            >
              {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Pages Viewport */}
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div
          className={
            readerMode === 'double'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-4 items-center'
              : readerMode === 'vertical'
                ? 'max-w-xl mx-auto space-y-6'
                : 'max-w-xl mx-auto'
          }
        >
          {displayedPages.map((pg) => (
            <PageRenderer
              key={pg.pageNumber}
              page={pg}
              lang={textLang}
              mangaTitle={textLang === 'hi' ? manga.titleHi : manga.title}
              chapterNumber={chapter.number}
            />
          ))}
        </div>

        {/* Bottom Navigation Controls */}
        <div className="mt-8 max-w-xl mx-auto space-y-4">
          {readerMode !== 'vertical' && (
            <div className="flex items-center gap-4">
              <span className="text-xs font-mono tabular-nums opacity-75">
                Page {pageIdx + 1} / {chapter.pages.length}
              </span>
              <input
                type="range"
                aria-label="Navigate manga pages"
                min={0}
                max={Math.max(0, chapter.pages.length - 1)}
                value={pageIdx}
                onChange={(e) => setPageIdx(Number(e.target.value))}
                className="flex-1 accent-[#06B6D4] cursor-pointer"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={goPrev}
              disabled={pageIdx === 0 && !prevChapter}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-current/20 text-sm font-medium disabled:opacity-35 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{pageIdx === 0 && prevChapter ? `Prev Chapter (${prevChapter.number})` : 'Previous Page'}</span>
            </button>

            <span className="inline-flex items-center gap-1.5 text-xs font-mono opacity-75">
              <BookOpen className="w-3.5 h-3.5" />
              Ch {chapter.number}
            </span>

            <button
              type="button"
              onClick={goNext}
              disabled={pageIdx + stepSize >= chapter.pages.length && !nextChapter}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold disabled:opacity-35 cursor-pointer"
            >
              <span>
                {pageIdx + stepSize >= chapter.pages.length && nextChapter
                  ? `Next Chapter (${nextChapter.number})`
                  : 'Next Page'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
