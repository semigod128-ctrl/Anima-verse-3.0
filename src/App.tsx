/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AdminDashboardPage } from './components/AdminDashboardPage.tsx';
import { AnimeDetailPage } from './components/AnimeDetailPage.tsx';
import { AnimeDiscoveryPage } from './components/AnimeDiscoveryPage.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { HomePage } from './components/HomePage.tsx';
import { MangaDetailPage, MangaLibraryPage } from './components/MangaLibraryPage.tsx';
import { MangaReaderPage } from './components/MangaReaderPage.tsx';
import { Navbar } from './components/Navbar.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SchedulePage } from './components/SchedulePage.tsx';
import { UserDashboardPage } from './components/UserDashboardPage.tsx';
import { VideoPlayerPage } from './components/VideoPlayerPage.tsx';
import { WatchTogetherPage } from './components/WatchTogetherPage.tsx';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { t } from './i18n/translations.ts';

const NexomaShell: React.FC = () => {
  const { route, navigate, uiLanguage, toast } = useApp();

  const renderPage = () => {
    switch (route.page) {
      case 'home':
        return <HomePage />;
      case 'anime':
        return (
          <AnimeDiscoveryPage
            presetType={route.presetType}
            presetGenre={route.presetGenre}
            presetLetter={route.presetLetter}
            presetLanguage={route.presetLanguage}
          />
        );
      case 'anime-detail':
        return <AnimeDetailPage animeId={route.animeId} />;
      case 'watch':
        return (
          <VideoPlayerPage
            animeId={route.animeId}
            episodeId={route.episodeId}
            initialTrailerMode={route.openTrailer}
          />
        );
      case 'manga':
        return <MangaLibraryPage presetGenre={route.presetGenre} />;
      case 'manga-detail':
        return <MangaDetailPage mangaId={route.mangaId} />;
      case 'read':
        return <MangaReaderPage mangaId={route.mangaId} chapterId={route.chapterId} />;
      case 'schedule':
        return <SchedulePage />;
      case 'watch-together':
        return (
          <WatchTogetherPage
            initialRoomId={route.roomId}
            initialAnimeId={route.animeId}
            initialEpisodeId={route.episodeId}
          />
        );
      case 'dashboard':
        return <UserDashboardPage initialTab={route.tab} />;
      case 'admin':
        return <AdminDashboardPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] text-[#0F172A] dark:bg-[#090B12] dark:text-white transition-colors duration-200">
      <Navbar />
      <main className="flex-1">{renderPage()}</main>

      {/* Clean Minimal Footer */}
      {route.page !== 'read' && (
        <footer className="border-t border-slate-200 dark:border-white/8 bg-white dark:bg-[#0B0E17]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-md">
              <p className="font-display font-bold text-base text-slate-900 dark:text-white">
                Nexoma Anime
              </p>
              <p className="text-xs text-slate-500 dark:text-[#9CA3AF] leading-relaxed">
                {t(uiLanguage, 'licensedNotice')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600 dark:text-[#9CA3AF]">
              <button
                type="button"
                onClick={() => navigate({ page: 'anime' })}
                className="hover:text-[#8B5CF6] cursor-pointer"
              >
                Anime Catalog
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'manga' })}
                className="hover:text-[#06B6D4] cursor-pointer"
              >
                Manga Library
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'schedule' })}
                className="hover:text-[#8B5CF6] cursor-pointer"
              >
                Release Calendar
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'watch-together' })}
                className="hover:text-[#06B6D4] cursor-pointer"
              >
                Watch Together
              </button>
              <PWAInstallButton compact />
            </div>
          </div>
        </footer>
      )}

      <OfflineIndicator />

      {/* Subtle Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl bg-[#111522] text-white border border-white/15 shadow-2xl text-xs font-medium"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <NexomaShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
