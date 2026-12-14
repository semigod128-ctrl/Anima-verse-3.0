import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Captions,
  FastForward,
  Film,
  Grid2x2,
  Lightbulb,
  List,
  Maximize,
  Minimize,
  Pause,
  Play,
  RectangleHorizontal,
  Rewind,
  Search,
  Server,
  Settings,
  Share2,
  SkipBack,
  SkipForward,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { MediaLanguage, SubtitleLanguage } from '../types/index.ts';
import { MediaImage } from './MediaImage.tsx';

interface VideoPlayerPageProps {
  animeId: string;
  episodeId: string;
  initialTrailerMode?: boolean;
  // Optional Watch Together external sync hooks
  syncState?: {
    isPlaying: boolean;
    currentTime: number;
    playbackRate: number;
  };
  onSyncEmit?: (patch: {
    isPlaying?: boolean;
    currentTime?: number;
    playbackRate?: number;
    episodeId?: string;
  }) => void;
  embedded?: boolean;
}

type ServerSource = 'hd-1' | 'hd-2' | 'partner-720' | 'youtube-trailer';

const SUBTITLE_SCRIPTS: Record<Exclude<SubtitleLanguage, 'Off'>, string[]> = {
  English: [
    'Opening sequence complete — licensed simulcast audio synchronized.',
    'Every clash across this arc raises the stakes for the entire squad.',
    'Hold the formation! Watch for the counter-strike from above!',
    'No matter what awaits beyond the next gate, we move forward together.',
  ],
  Hindi: [
    'ओपनिंग सीक्वेंस समाप्त — हिंदी डब और सबटाइटल सिंक हैं।',
    'इस अध्याय में हर मुकाबला हमारी टीम के लिए नई चुनौती लेकर आता है।',
    'अपनी स्थिति बनाए रखो! ऊपर से आने वाले वार पर नज़र रखो!',
    'आगे चाहे कितनी भी बड़ी बाधा आए, हम सब मिलकर आगे बढ़ेंगे।',
  ],
  Japanese: [
    'オープニング終了——公式サイマルキャスト音声と同期済み。',
    'この章の戦いは、仲間全員の運命を賭けた試練になる。',
    '陣形を崩すな！上空からの反撃に備えろ！',
    'この先に何が待っていようと、俺たちは前へ進む。',
  ],
};

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VideoPlayerPage: React.FC<VideoPlayerPageProps> = ({
  animeId,
  episodeId,
  initialTrailerMode = false,
  syncState,
  onSyncEmit,
  embedded = false,
}) => {
  const {
    animeCatalog,
    uiLanguage,
    preferredAudio,
    preferredSubtitle,
    watchHistory,
    saveWatchProgress,
    ensureAnimeLoaded,
    showToast,
    navigate,
  } = useApp();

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

  const episodeIndex = useMemo(() => {
    const idx = anime.episodes.findIndex((e) => e.id === episodeId);
    return idx >= 0 ? idx : 0;
  }, [anime.episodes, episodeId]);

  const episode = anime.episodes[episodeIndex] ?? anime.episodes[0];
  const prevEpisode = episodeIndex > 0 ? anime.episodes[episodeIndex - 1] : null;
  const nextEpisode =
    episodeIndex < anime.episodes.length - 1 ? anime.episodes[episodeIndex + 1] : null;

  const savedHistory = watchHistory[episode.id];
  const [resumePromptSeconds, setResumePromptSeconds] = useState<number | null>(
    !embedded && savedHistory && savedHistory.progressSeconds > 15 && !savedHistory.completed
      ? savedHistory.progressSeconds
      : null
  );

  const [serverSource, setServerSource] = useState<ServerSource>(
    initialTrailerMode && anime.trailerId && !embedded ? 'youtube-trailer' : 'hd-1'
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [quality, setQuality] = useState<'1080p' | '720p' | '480p'>(
    episode.streams[0]?.quality ?? '1080p'
  );
  const [audioTrack, setAudioTrack] = useState<MediaLanguage>(
    episode.availableAudio.includes(preferredAudio) ? preferredAudio : episode.availableAudio[0]
  );
  const [subtitleTrack, setSubtitleTrack] = useState<SubtitleLanguage>(
    preferredSubtitle === 'Off' ||
      episode.availableSubtitles.includes(preferredSubtitle as MediaLanguage)
      ? preferredSubtitle
      : episode.availableSubtitles[0] ?? 'Off'
  );
  const [theaterMode, setTheaterMode] = useState(false);
  const [lightsOff, setLightsOff] = useState(false);
  const [autoSkipIntro, setAutoSkipIntro] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [autoplayNext, setAutoplayNext] = useState(true);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);
  const [settingsTab, setSettingsTab] = useState<'none' | 'settings' | 'captions'>('none');

  // Miruro-style searchable episode drawer state
  const [episodeSearch, setEpisodeSearch] = useState('');
  const [episodeLayout, setEpisodeLayout] = useState<'grid' | 'list'>(
    anime.episodes.length > 8 ? 'grid' : 'list'
  );

  const playerShellRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const lastSavedRef = useRef<number>(0);

  const activeStream = useMemo(
    () => episode.streams.find((s) => s.quality === quality) ?? episode.streams[0],
    [episode.streams, quality]
  );

  // Sync when episode changes
  useEffect(() => {
    setCurrentTime(0);
    setIsPlaying(false);
    setNextCountdown(null);
    setQuality(episode.streams[0]?.quality ?? '1080p');
    setAudioTrack(
      episode.availableAudio.includes(preferredAudio) ? preferredAudio : episode.availableAudio[0]
    );
    if (!initialTrailerMode) {
      setServerSource('hd-1');
    }
    const hist = watchHistory[episode.id];
    setResumePromptSeconds(
      !embedded && hist && hist.progressSeconds > 15 && !hist.completed ? hist.progressSeconds : null
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episode.id]);

  // Honor initialTrailerMode changes
  useEffect(() => {
    if (initialTrailerMode && anime.trailerId && !embedded) {
      setServerSource('youtube-trailer');
      setIsPlaying(false);
    }
  }, [initialTrailerMode, anime.trailerId, embedded]);

  // Apply external Watch Together sync updates
  useEffect(() => {
    if (!syncState) return;
    setIsPlaying(syncState.isPlaying);
    setPlaybackRate(syncState.playbackRate);
    setCurrentTime((prev) =>
      Math.abs(prev - syncState.currentTime) > 1.5 ? syncState.currentTime : prev
    );
  }, [syncState]);

  // Preload artwork image for crisp HTML5 Canvas preview rendering
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = episode.thumbnail || anime.bannerImage || anime.posterImage;
    img.onload = () => {
      imgRef.current = img;
    };
  }, [episode.thumbnail, anime.bannerImage, anime.posterImage]);

  // Auto-skip intro between 10s and 90s for full episodes
  const inIntroWindow =
    serverSource !== 'youtube-trailer' &&
    episode.durationSeconds >= 180 &&
    currentTime >= 10 &&
    currentTime < 90;

  useEffect(() => {
    if (autoSkipIntro && inIntroWindow && isPlaying) {
      setCurrentTime(90);
      if (videoElRef.current) videoElRef.current.currentTime = 90;
      onSyncEmit?.({ currentTime: 90 });
      showToast('Intro skipped automatically (01:30)');
    }
  }, [autoSkipIntro, inIntroWindow, isPlaying, onSyncEmit, showToast]);

  // Playback timer & HTML5 canvas frame renderer (used when not in YouTube Trailer mode)
  useEffect(() => {
    if (serverSource === 'youtube-trailer') return;

    if (activeStream?.providerUrl && videoElRef.current) {
      videoElRef.current.playbackRate = playbackRate;
      videoElRef.current.volume = isMuted ? 0 : volume;
      if (isPlaying) {
        void videoElRef.current.play().catch(() => {});
      } else {
        videoElRef.current.pause();
      }
      return;
    }

    let rafId = 0;
    let lastTick = performance.now();

    const renderFrame = (now: number) => {
      const dt = (now - lastTick) / 1000;
      lastTick = now;

      if (isPlaying) {
        setCurrentTime((prev) => {
          const next = prev + dt * playbackRate;
          if (next >= episode.durationSeconds) {
            setIsPlaying(false);
            if (autoplayNext && nextEpisode && !embedded) {
              setNextCountdown(5);
            }
            return episode.durationSeconds;
          }
          return next;
        });
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = '#090B12';
        ctx.fillRect(0, 0, w, h);

        if (imgRef.current) {
          const zoom = 1.04 + Math.sin(now * 0.00035) * 0.03;
          const drawW = w * zoom;
          const drawH = h * zoom;
          const ox = (w - drawW) / 2 + Math.cos(now * 0.00025) * 12;
          const oy = (h - drawH) / 2;
          ctx.globalAlpha = 0.88;
          ctx.drawImage(imgRef.current, ox, oy, drawW, drawH);
          ctx.globalAlpha = 1;
        }

        // Subtle atmospheric motion particles driven by playback speed
        const tSec = now * 0.001;
        for (let i = 0; i < 24; i++) {
          const px = ((i * 97 + tSec * (isPlaying ? 26 * playbackRate : 4)) % (w + 40)) - 20;
          const py = ((i * 53 + Math.sin(tSec + i) * 18) % h + h) % h;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(139, 92, 246, 0.45)' : 'rgba(6, 182, 212, 0.45)';
          ctx.beginPath();
          ctx.arc(px, py, (i % 3) + 1.2, 0, Math.PI * 2);
          ctx.fill();
        }

        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, 'rgba(9,11,18,0.45)');
        grad.addColorStop(0.5, 'rgba(9,11,18,0.05)');
        grad.addColorStop(1, 'rgba(9,11,18,0.75)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    serverSource,
    activeStream?.providerUrl,
    autoplayNext,
    embedded,
    episode.durationSeconds,
    isMuted,
    isPlaying,
    nextEpisode,
    playbackRate,
    volume,
  ]);

  // Auto-save watch progress every 5 seconds while playing
  useEffect(() => {
    if (serverSource === 'youtube-trailer' || currentTime < 3) return;
    if (Math.abs(currentTime - lastSavedRef.current) >= 5 || !isPlaying) {
      lastSavedRef.current = currentTime;
      void saveWatchProgress(episode.id, anime.id, currentTime, episode.durationSeconds);
    }
  }, [
    serverSource,
    currentTime,
    isPlaying,
    episode.id,
    anime.id,
    episode.durationSeconds,
    saveWatchProgress,
  ]);

  // Autoplay next episode countdown
  useEffect(() => {
    if (nextCountdown === null || !nextEpisode) return;
    if (nextCountdown <= 0) {
      setNextCountdown(null);
      navigate({ page: 'watch', animeId: anime.id, episodeId: nextEpisode.id });
      return;
    }
    const timer = window.setTimeout(
      () => setNextCountdown((c) => (c !== null ? c - 1 : null)),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [nextCountdown, nextEpisode, anime.id, navigate]);

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      onSyncEmit?.({ isPlaying: next, currentTime });
      return next;
    });
  }, [currentTime, onSyncEmit]);

  const handleSeek = useCallback(
    (newTime: number) => {
      const clamped = Math.max(0, Math.min(episode.durationSeconds, newTime));
      setCurrentTime(clamped);
      if (videoElRef.current) {
        videoElRef.current.currentTime = clamped;
      }
      onSyncEmit?.({ currentTime: clamped });
    },
    [episode.durationSeconds, onSyncEmit]
  );

  const toggleFullscreen = useCallback(() => {
    const el = playerShellRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el
        .requestFullscreen?.()
        .then(() => setIsFullscreen(true))
        .catch(() => {});
    } else {
      void document
        .exitFullscreen?.()
        .then(() => setIsFullscreen(false))
        .catch(() => {});
    }
  }, []);

  const handleShareTimestamp = useCallback(() => {
    const note = `${anime.title} · EP ${episode.number} (${audioTrack}) at ${formatClock(currentTime)}`;
    void navigator.clipboard?.writeText(note).catch(() => {});
    showToast(`Copied: ${note}`);
  }, [anime.title, episode.number, audioTrack, currentTime, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape' && lightsOff) {
        setLightsOff(false);
        return;
      }
      if (serverSource === 'youtube-trailer') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        handleSeek(currentTime + 10);
      } else if (e.key === 'ArrowLeft') {
        handleSeek(currentTime - 10);
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((m) => !m);
      } else if (e.key.toLowerCase() === 't' && !embedded) {
        setTheaterMode((v) => !v);
      } else if (e.key.toLowerCase() === 'l' && !embedded) {
        setLightsOff((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentTime, embedded, handleSeek, lightsOff, serverSource, toggleFullscreen, togglePlay]);

  const currentSubtitleLine = useMemo(() => {
    if (subtitleTrack === 'Off') return null;
    const lines = SUBTITLE_SCRIPTS[subtitleTrack];
    const index = Math.floor(currentTime / 6) % lines.length;
    return lines[index];
  }, [subtitleTrack, currentTime]);

  const filteredEpisodes = useMemo(() => {
    const q = episodeSearch.trim().toLowerCase();
    if (!q) return anime.episodes;
    return anime.episodes.filter(
      (ep) =>
        String(ep.number).includes(q) ||
        ep.title.toLowerCase().includes(q) ||
        ep.titleHi.toLowerCase().includes(q)
    );
  }, [anime.episodes, episodeSearch]);

  const progressPercent = (currentTime / Math.max(1, episode.durationSeconds)) * 100;

  const serverLabel =
    serverSource === 'hd-1'
      ? 'Nexoma HD-1'
      : serverSource === 'hd-2'
      ? 'Nexoma HD-2'
      : serverSource === 'partner-720'
      ? 'Partner CDN'
      : 'Official YouTube Trailer';

  return (
    <div className={embedded ? '' : 'max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20 space-y-6'}>
      {/* Lights Off Cinema Backdrop */}
      {lightsOff && !embedded && (
        <div
          role="presentation"
          onClick={() => setLightsOff(false)}
          className="fixed inset-0 z-30 bg-black/90 transition-opacity cursor-pointer"
        />
      )}

      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate({ page: 'anime-detail', animeId: anime.id })}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>
              {uiLanguage === 'hi' ? anime.titleHi : anime.title} — Episode {episode.number}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              navigate({ page: 'watch-together', animeId: anime.id, episodeId: episode.id })
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#06B6D4]/15 text-[#0891B2] dark:text-[#22D3EE] text-xs font-semibold hover:bg-[#06B6D4]/25 transition-colors cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Start Watch Together</span>
          </button>
        </div>
      )}

      <div
        className={`grid gap-6 ${
          theaterMode || embedded ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
        }`}
      >
        {/* Video Player Container (elevated above Lights Off backdrop) */}
        <div
          className={`${theaterMode || embedded ? 'col-span-1' : 'lg:col-span-8 xl:col-span-9'} ${
            lightsOff && !embedded ? 'relative z-40' : ''
          }`}
        >
          <div
            ref={playerShellRef}
            className="relative rounded-2xl overflow-hidden bg-[#090B12] border border-slate-200 dark:border-white/10 shadow-2xl select-none"
          >
            <div className="relative aspect-video w-full bg-black">
              {serverSource === 'youtube-trailer' && anime.trailerId ? (
                <iframe
                  title={`${anime.title} Official Trailer`}
                  src={`https://www.youtube.com/embed/${encodeURIComponent(anime.trailerId)}?autoplay=1&rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : activeStream?.providerUrl ? (
                <video
                  ref={videoElRef}
                  src={activeStream.providerUrl}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onClick={togglePlay}
                  className="w-full h-full object-contain cursor-pointer"
                />
              ) : (
                <canvas
                  ref={canvasRef}
                  width={1280}
                  height={720}
                  onClick={togglePlay}
                  className="w-full h-full object-cover cursor-pointer"
                />
              )}

              {/* Overlays only apply to HTML5 / Canvas Player mode */}
              {serverSource !== 'youtube-trailer' && (
                <>
                  {/* Top Overlay: Episode & Licensed Track Indicator */}
                  <div className="absolute top-0 left-0 right-0 p-4 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent pointer-events-none">
                    <div className="min-w-0">
                      <p className="text-xs font-mono tabular-nums text-[#67E8F9]">
                        EP {String(episode.number).padStart(2, '0')} · {quality} · Audio: {audioTrack}
                      </p>
                      <p className="text-sm font-semibold text-white truncate">
                        {uiLanguage === 'hi' ? episode.titleHi : episode.title}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-white/75 hidden sm:inline">
                      {serverLabel}
                    </span>
                  </div>

                  {/* Center Play Button Overlay when paused */}
                  {!isPlaying && nextCountdown === null && (
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label="Play video"
                      className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-[#8B5CF6]/90 hover:bg-[#8B5CF6] text-white flex items-center justify-center shadow-2xl transition-transform hover:scale-105 cursor-pointer"
                    >
                      <Play className="w-7 h-7 fill-white ml-0.5" />
                    </button>
                  )}

                  {/* Interactive Skip Intro Button (10s - 90s) */}
                  {inIntroWindow && !autoSkipIntro && (
                    <button
                      type="button"
                      onClick={() => {
                        handleSeek(90);
                        showToast('Skipped opening intro');
                      }}
                      className="absolute bottom-24 right-4 z-20 px-4 py-2 rounded-xl bg-white/95 hover:bg-white text-[#090B12] text-xs font-semibold shadow-xl transition-transform hover:scale-105 cursor-pointer"
                    >
                      Skip Intro →
                    </button>
                  )}

                  {/* Resume Playback Banner */}
                  {resumePromptSeconds !== null && (
                    <div className="absolute top-16 left-4 z-20 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#111522]/95 border border-white/15 text-xs text-white shadow-xl">
                      <span>Resume from {formatClock(resumePromptSeconds)}?</span>
                      <button
                        type="button"
                        onClick={() => {
                          handleSeek(resumePromptSeconds);
                          setResumePromptSeconds(null);
                          setIsPlaying(true);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#8B5CF6] font-semibold cursor-pointer"
                      >
                        Resume
                      </button>
                      <button
                        type="button"
                        onClick={() => setResumePromptSeconds(null)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  {/* Autoplay Next Episode Overlay */}
                  {nextCountdown !== null && nextEpisode && (
                    <div className="absolute inset-0 z-20 bg-black/80 flex flex-col items-center justify-center p-6 text-center">
                      <p className="text-xs font-mono text-[#06B6D4]">UP NEXT IN {nextCountdown}s</p>
                      <h4 className="mt-2 text-xl font-display font-bold text-white">
                        Episode {nextEpisode.number}: {nextEpisode.title}
                      </h4>
                      <div className="mt-5 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            navigate({
                              page: 'watch',
                              animeId: anime.id,
                              episodeId: nextEpisode.id,
                            })
                          }
                          className="px-5 py-2.5 rounded-xl bg-[#8B5CF6] text-white text-sm font-semibold cursor-pointer"
                        >
                          Play Next Now
                        </button>
                        <button
                          type="button"
                          onClick={() => setNextCountdown(null)}
                          className="px-4 py-2.5 rounded-xl bg-white/15 text-white text-sm font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Live Subtitles */}
                  {currentSubtitleLine && (
                    <div className="absolute bottom-20 left-4 right-4 flex justify-center pointer-events-none">
                      <p className="px-4 py-1.5 rounded-lg bg-black/75 text-white text-sm sm:text-base font-medium text-center max-w-2xl leading-snug">
                        {currentSubtitleLine}
                      </p>
                    </div>
                  )}

                  {/* Settings / Track Popover */}
                  {settingsTab !== 'none' && (
                    <div className="absolute bottom-20 right-4 z-30 w-64 rounded-xl bg-[#111522]/95 border border-white/15 p-4 text-white shadow-2xl space-y-3">
                      {settingsTab === 'captions' ? (
                        <>
                          <p className="text-xs font-semibold text-slate-300">Subtitles</p>
                          <div className="space-y-1">
                            {(['Off', ...episode.availableSubtitles] as SubtitleLanguage[]).map(
                              (sub) => (
                                <button
                                  key={sub}
                                  type="button"
                                  onClick={() => {
                                    setSubtitleTrack(sub);
                                    setSettingsTab('none');
                                  }}
                                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                                    subtitleTrack === sub
                                      ? 'bg-[#8B5CF6] text-white'
                                      : 'text-slate-300 hover:bg-white/10'
                                  }`}
                                >
                                  {sub === 'Hindi' ? 'हिन्दी (Hindi)' : sub}
                                </button>
                              )
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <p className="text-xs font-semibold text-slate-300 mb-1.5">
                              Audio Track
                            </p>
                            <div className="grid grid-cols-3 gap-1">
                              {episode.availableAudio.map((lang) => (
                                <button
                                  key={lang}
                                  type="button"
                                  onClick={() => setAudioTrack(lang)}
                                  className={`py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                                    audioTrack === lang
                                      ? 'bg-[#06B6D4] text-[#090B12]'
                                      : 'bg-white/8 text-slate-300 hover:bg-white/15'
                                  }`}
                                >
                                  {lang}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-300 mb-1.5">
                              Video Quality
                            </p>
                            <div className="grid grid-cols-3 gap-1">
                              {episode.streams.map((st) => (
                                <button
                                  key={st.quality}
                                  type="button"
                                  onClick={() => setQuality(st.quality)}
                                  className={`py-1.5 rounded-lg text-xs font-mono cursor-pointer ${
                                    quality === st.quality
                                      ? 'bg-[#8B5CF6] text-white'
                                      : 'bg-white/8 text-slate-300 hover:bg-white/15'
                                  }`}
                                >
                                  {st.quality}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-300 mb-1.5">
                              Playback Speed
                            </p>
                            <div className="grid grid-cols-4 gap-1">
                              {[0.75, 1, 1.25, 1.5].map((rate) => (
                                <button
                                  key={rate}
                                  type="button"
                                  onClick={() => {
                                    setPlaybackRate(rate);
                                    onSyncEmit?.({ playbackRate: rate });
                                  }}
                                  className={`py-1 rounded-lg text-xs font-mono cursor-pointer ${
                                    playbackRate === rate
                                      ? 'bg-[#8B5CF6] text-white'
                                      : 'bg-white/8 text-slate-300 hover:bg-white/15'
                                  }`}
                                >
                                  {rate}x
                                </button>
                              ))}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Bottom Control Bar */}
                  <div className="absolute bottom-0 left-0 right-0 px-4 pb-3 pt-8 bg-gradient-to-t from-black/95 via-black/70 to-transparent space-y-2.5">
                    {/* Seek Bar */}
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-mono tabular-nums text-slate-200 w-11">
                        {formatClock(currentTime)}
                      </span>
                      <input
                        type="range"
                        aria-label="Seek video timeline"
                        min={0}
                        max={episode.durationSeconds}
                        step={1}
                        value={Math.floor(currentTime)}
                        onChange={(e) => handleSeek(Number(e.target.value))}
                        className="flex-1 h-1.5 accent-[#8B5CF6] cursor-pointer"
                        style={{
                          background: `linear-gradient(to right, #8B5CF6 ${progressPercent}%, rgba(255,255,255,0.22) ${progressPercent}%)`,
                        }}
                      />
                      <span className="text-[11px] font-mono tabular-nums text-slate-300 w-11 text-right">
                        {formatClock(episode.durationSeconds)}
                      </span>
                    </div>

                    {/* Buttons Row */}
                    <div className="flex items-center justify-between gap-2 text-white">
                      <div className="flex items-center gap-1 sm:gap-2">
                        <button
                          type="button"
                          onClick={togglePlay}
                          aria-label={isPlaying ? 'Pause' : 'Play'}
                          className="p-2 rounded-lg hover:bg-white/12 cursor-pointer"
                        >
                          {isPlaying ? (
                            <Pause className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4 fill-white" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSeek(currentTime - 10)}
                          aria-label="Rewind 10 seconds"
                          className="p-2 rounded-lg hover:bg-white/12 cursor-pointer"
                        >
                          <Rewind className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSeek(currentTime + 10)}
                          aria-label="Forward 10 seconds"
                          className="p-2 rounded-lg hover:bg-white/12 cursor-pointer"
                        >
                          <FastForward className="w-4 h-4" />
                        </button>

                        {prevEpisode && !embedded && (
                          <button
                            type="button"
                            onClick={() =>
                              navigate({
                                page: 'watch',
                                animeId: anime.id,
                                episodeId: prevEpisode.id,
                              })
                            }
                            aria-label="Previous episode"
                            className="p-2 rounded-lg hover:bg-white/12 cursor-pointer hidden sm:inline-flex"
                          >
                            <SkipBack className="w-4 h-4" />
                          </button>
                        )}

                        {nextEpisode && !embedded && (
                          <button
                            type="button"
                            onClick={() =>
                              navigate({
                                page: 'watch',
                                animeId: anime.id,
                                episodeId: nextEpisode.id,
                              })
                            }
                            aria-label="Next episode"
                            className="p-2 rounded-lg hover:bg-white/12 cursor-pointer hidden sm:inline-flex"
                          >
                            <SkipForward className="w-4 h-4" />
                          </button>
                        )}

                        {/* Volume */}
                        <div className="hidden md:flex items-center gap-2 ml-1">
                          <button
                            type="button"
                            onClick={() => setIsMuted((m) => !m)}
                            aria-label={isMuted ? 'Unmute' : 'Mute'}
                            className="p-2 rounded-lg hover:bg-white/12 cursor-pointer"
                          >
                            {isMuted || volume === 0 ? (
                              <VolumeX className="w-4 h-4" />
                            ) : (
                              <Volume2 className="w-4 h-4" />
                            )}
                          </button>
                          <input
                            type="range"
                            aria-label="Volume"
                            min={0}
                            max={1}
                            step={0.05}
                            value={isMuted ? 0 : volume}
                            onChange={(e) => {
                              setIsMuted(false);
                              setVolume(Number(e.target.value));
                            }}
                            className="w-20 h-1 accent-[#06B6D4] cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-1 sm:gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSettingsTab((v) => (v === 'captions' ? 'none' : 'captions'))
                          }
                          aria-label="Subtitles"
                          className={`p-2 rounded-lg hover:bg-white/12 cursor-pointer ${
                            subtitleTrack !== 'Off' ? 'text-[#06B6D4]' : 'text-white'
                          }`}
                        >
                          <Captions className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setSettingsTab((v) => (v === 'settings' ? 'none' : 'settings'))
                          }
                          aria-label="Audio, quality, and speed settings"
                          className="p-2 rounded-lg hover:bg-white/12 cursor-pointer"
                        >
                          <Settings className="w-4 h-4" />
                        </button>

                        {!embedded && (
                          <button
                            type="button"
                            onClick={() => setTheaterMode((v) => !v)}
                            aria-label="Toggle theater mode"
                            className={`hidden lg:inline-flex p-2 rounded-lg hover:bg-white/12 cursor-pointer ${
                              theaterMode ? 'text-[#8B5CF6]' : 'text-white'
                            }`}
                          >
                            <RectangleHorizontal className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={toggleFullscreen}
                          aria-label="Fullscreen"
                          className="p-2 rounded-lg hover:bg-white/12 cursor-pointer"
                        >
                          {isFullscreen ? (
                            <Minimize className="w-4 h-4" />
                          ) : (
                            <Maximize className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Miruro / AniKoto Cinema Control & Server Bar below Video */}
          {!embedded && (
            <div className="mt-4 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-4 space-y-4">
              {/* Row 1: Utility Controls (Lights Off, Auto-Skip Intro, Autoplay, Theater, Share) */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-white/8">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLightsOff((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      lightsOff
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-slate-100 dark:bg-white/6 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/12'
                    }`}
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>{lightsOff ? 'Lights On' : 'Lights Off'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAutoSkipIntro((v) => !v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      autoSkipIntro
                        ? 'bg-[#8B5CF6] text-white'
                        : 'bg-slate-100 dark:bg-white/6 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/12'
                    }`}
                  >
                    Auto-Skip Intro: {autoSkipIntro ? 'On' : 'Off'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setAutoplayNext((v) => !v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      autoplayNext
                        ? 'bg-[#06B6D4]/20 text-[#0891B2] dark:text-[#67E8F9]'
                        : 'bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-[#9CA3AF]'
                    }`}
                  >
                    Autoplay Next: {autoplayNext ? 'On' : 'Off'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheaterMode((v) => !v)}
                    className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      theaterMode
                        ? 'bg-[#8B5CF6]/20 text-[#7C3AED] dark:text-[#C4B5FD]'
                        : 'bg-slate-100 dark:bg-white/6 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <RectangleHorizontal className="w-3.5 h-3.5" />
                    <span>Theater</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleShareTimestamp}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/6 hover:bg-slate-200 dark:hover:bg-white/12 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share Timestamp</span>
                </button>
              </div>

              {/* Row 2: Server & Official Trailer Selector + Audio/Sub Track Switcher */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-[#9CA3AF] font-medium">
                    <Server className="w-3.5 h-3.5 text-[#8B5CF6]" />
                    Stream Source / Mirror
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'hd-1', label: 'HD-1 (Primary)' },
                        { id: 'hd-2', label: 'HD-2 (Low-Latency)' },
                        { id: 'partner-720', label: 'Partner CDN' },
                      ] as const
                    ).map((srv) => (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => {
                          setServerSource(srv.id);
                          showToast(`Switched stream source to ${srv.label}`);
                        }}
                        className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          serverSource === srv.id
                            ? 'bg-[#8B5CF6] text-white'
                            : 'bg-slate-100 dark:bg-white/6 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/12'
                        }`}
                      >
                        {srv.label}
                      </button>
                    ))}
                    {anime.trailerId && (
                      <button
                        type="button"
                        onClick={() => {
                          setServerSource('youtube-trailer');
                          setIsPlaying(false);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          serverSource === 'youtube-trailer'
                            ? 'bg-[#06B6D4] text-[#090B12] font-semibold'
                            : 'bg-[#06B6D4]/15 text-[#0891B2] dark:text-[#67E8F9] hover:bg-[#06B6D4]/25'
                        }`}
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>Official Trailer (YouTube)</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-slate-500 dark:text-[#9CA3AF] font-medium">
                    Audio Dub / Sub Track
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {episode.availableAudio.map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => {
                          if (serverSource === 'youtube-trailer') setServerSource('hd-1');
                          setAudioTrack(lang);
                          showToast(
                            `Audio track set to ${
                              lang === 'Japanese' ? 'Japanese (Sub)' : `${lang} Dub`
                            }`
                          );
                        }}
                        className={`px-3 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          audioTrack === lang && serverSource !== 'youtube-trailer'
                            ? 'bg-[#06B6D4] text-[#090B12] font-semibold'
                            : 'bg-slate-100 dark:bg-white/6 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/12'
                        }`}
                      >
                        {lang === 'Japanese' ? 'JP Sub' : `${lang} Dub`}
                      </button>
                    ))}
                    <span className="text-slate-400 px-1" aria-hidden="true">
                      |
                    </span>
                    {(['English', 'Hindi', 'Off'] as SubtitleLanguage[]).map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setSubtitleTrack(sub)}
                        className={`px-2.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          subtitleTrack === sub
                            ? 'bg-[#8B5CF6]/20 text-[#7C3AED] dark:text-[#DDD6FE]'
                            : 'bg-slate-100 dark:bg-white/6 text-slate-600 dark:text-[#9CA3AF]'
                        }`}
                      >
                        CC: {sub === 'Hindi' ? 'हिन्दी' : sub}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Episode Metadata below Player */}
          {!embedded && (
            <div className="mt-4 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
                    Episode {episode.number}:{' '}
                    {uiLanguage === 'hi' ? episode.titleHi : episode.title}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-1">
                    {anime.title} · {anime.studio} · Released {episode.releaseDate} · Audio:{' '}
                    {episode.availableAudio.join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {prevEpisode && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate({ page: 'watch', animeId: anime.id, episodeId: prevEpisode.id })
                      }
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/12 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/8 cursor-pointer"
                    >
                      Previous
                    </button>
                  )}
                  {nextEpisode && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate({ page: 'watch', animeId: anime.id, episodeId: nextEpisode.id })
                      }
                      className="px-3.5 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                    >
                      Next Episode
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-[#9CA3AF] leading-relaxed">
                {episode.synopsis}
              </p>
            </div>
          )}
        </div>

        {/* Miruro-Style Searchable Episode Drawer with Number Grid / List Toggle */}
        {!embedded && (
          <aside className={theaterMode ? 'col-span-1' : 'lg:col-span-4 xl:col-span-3'}>
            <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 dark:border-white/8 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-display font-bold text-slate-900 dark:text-white">
                    Episodes ({anime.episodes.length})
                  </h2>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-white/6">
                    <button
                      type="button"
                      onClick={() => setEpisodeLayout('grid')}
                      aria-label="Numbered grid layout"
                      className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                        episodeLayout === 'grid'
                          ? 'bg-white dark:bg-[#8B5CF6] text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-[#9CA3AF]'
                      }`}
                    >
                      <Grid2x2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEpisodeLayout('list')}
                      aria-label="Detailed list layout"
                      className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                        episodeLayout === 'list'
                          ? 'bg-white dark:bg-[#8B5CF6] text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500 dark:text-[#9CA3AF]'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={episodeSearch}
                    onChange={(e) => setEpisodeSearch(e.target.value)}
                    placeholder="Filter episode # or title..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>

              {episodeLayout === 'grid' ? (
                <div className="p-3 grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-4 gap-2 max-h-[540px] overflow-y-auto">
                  {filteredEpisodes.map((ep) => {
                    const active = ep.id === episode.id;
                    const watched = Boolean(watchHistory[ep.id]?.completed);
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        title={`Episode ${ep.number}: ${ep.title}`}
                        onClick={() =>
                          navigate({ page: 'watch', animeId: anime.id, episodeId: ep.id })
                        }
                        className={`h-10 rounded-lg font-mono tabular-nums text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#8B5CF6] text-white shadow-sm'
                            : watched
                            ? 'bg-[#06B6D4]/15 text-[#0891B2] dark:text-[#67E8F9] hover:bg-[#06B6D4]/25'
                            : 'bg-slate-100 dark:bg-white/6 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/12'
                        }`}
                      >
                        {String(ep.number).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-white/6 max-h-[540px] overflow-y-auto">
                  {filteredEpisodes.map((ep) => {
                    const active = ep.id === episode.id;
                    return (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() =>
                          navigate({ page: 'watch', animeId: anime.id, episodeId: ep.id })
                        }
                        className={`w-full flex items-center gap-3 p-3 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#8B5CF6]/15'
                            : 'hover:bg-slate-50 dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="w-20 aspect-video rounded-lg overflow-hidden shrink-0">
                          <MediaImage src={ep.thumbnail} alt={ep.title} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-mono tabular-nums text-[#7C3AED] dark:text-[#A78BFA]">
                            EP {String(ep.number).padStart(2, '0')} ·{' '}
                            {Math.round(ep.durationSeconds / 60)}m
                          </p>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                            {uiLanguage === 'hi' ? ep.titleHi : ep.title}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
