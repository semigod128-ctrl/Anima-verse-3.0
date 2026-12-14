import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import {
  INITIAL_NOTIFICATIONS,
  SAMPLE_MEDIA_PROVIDERS,
} from './src/data/catalog.ts';
import {
  getAnimeById,
  getLiveCatalog,
  getMangaById,
  searchAniListLive,
} from './src/services/anilist.ts';
import type {
  PlatformNotification,
  WatchTogetherMessage,
  WatchTogetherParticipant,
  WatchTogetherRoomState,
} from './src/types/index.ts';

import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const BOOTSTRAPPED_ADMIN_EMAIL = 'semigod128@gmail.com';

async function verifyAdminBearer(authHeader: string | undefined): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return false;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return false;
    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    return Boolean(
      u &&
        u.emailVerified === true &&
        typeof u.email === 'string' &&
        u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
    );
  } catch {
    return false;
  }
}

interface ServerRoom extends WatchTogetherRoomState {
  sockets: Map<WebSocket, WatchTogetherParticipant>;
  createdAt: number;
}

const rooms = new Map<string, ServerRoom>();
const allSockets = new Set<WebSocket>();
const liveNotifications: PlatformNotification[] = [...INITIAL_NOTIFICATIONS];

// Seed one public demo lobby room so users can immediately test Watch Together
const DEFAULT_ROOM_ID = 'NX-AURORA';
rooms.set(DEFAULT_ROOM_ID, {
  roomId: DEFAULT_ROOM_ID,
  roomName: 'Solo Leveling Simulcast Lounge',
  animeId: 'anilist-151807',
  episodeId: 'anilist-151807-ep-1',
  isPlaying: false,
  currentTime: 0,
  playbackRate: 1,
  participants: [],
  messages: [
    {
      id: 'sys-welcome-1',
      senderName: 'Nexoma Host',
      text: 'Welcome to Watch Together. Playback, seek, and episode changes sync live for everyone in this room.',
      timestamp: Date.now() - 60000,
    },
  ],
  sockets: new Map(),
  createdAt: Date.now(),
});

function serializeRoom(room: ServerRoom): WatchTogetherRoomState {
  return {
    roomId: room.roomId,
    roomName: room.roomName,
    animeId: room.animeId,
    episodeId: room.episodeId,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    playbackRate: room.playbackRate,
    participants: Array.from(room.sockets.values()),
    messages: room.messages.slice(-60),
  };
}

function broadcastToRoom(room: ServerRoom, payload: Record<string, unknown>, exclude?: WebSocket) {
  const data = JSON.stringify(payload);
  for (const sock of room.sockets.keys()) {
    if (sock !== exclude && sock.readyState === WebSocket.OPEN) {
      sock.send(data);
    }
  }
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'NX-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const createRoomSchema = z.object({
  roomName: z.string().trim().min(2).max(60),
  animeId: z.string().trim().min(1).max(80),
  episodeId: z.string().trim().min(1).max(100),
});

const recommendationSchema = z.object({
  favoriteGenres: z.array(z.string().max(40)).max(15).default([]),
  watchedAnimeIds: z.array(z.string().max(80)).max(100).default([]),
  preferredAudio: z.enum(['Hindi', 'English', 'Japanese']).default('Hindi'),
});

const broadcastNotifSchema = z.object({
  title: z.string().trim().min(3).max(90),
  titleHi: z.string().trim().min(2).max(120).optional(),
  message: z.string().trim().min(5).max(280),
  animeId: z.string().trim().max(80).optional(),
  mangaId: z.string().trim().max(80).optional(),
  kind: z.enum(['episode', 'chapter', 'watch_together']).default('episode'),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers compatible with iframe embedding
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '256kb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 160,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a moment and try again.' },
  });
  app.use('/api', apiLimiter);

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'nexoma-anime', roomsActive: rooms.size });
  });

  // Catalog endpoint with live AniList integration, filtering, and sorting
  app.get('/api/catalog', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60');
    const bundle = await getLiveCatalog();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    const year = typeof req.query.year === 'string' ? Number(req.query.year) : 0;
    const season = typeof req.query.season === 'string' ? req.query.season.trim() : '';
    const type = typeof req.query.type === 'string' ? req.query.type.trim() : '';
    const language = typeof req.query.language === 'string' ? req.query.language.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'popularity';

    let anime = [...bundle.anime];
    if (q) {
      anime = anime.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.titleHi.toLowerCase().includes(q) ||
          a.nativeTitle.toLowerCase().includes(q) ||
          a.genres.some((g) => g.toLowerCase().includes(q)) ||
          a.studio.toLowerCase().includes(q)
      );
    }
    if (genre && genre !== 'All') {
      anime = anime.filter((a) => a.genres.includes(genre));
    }
    if (year > 0) {
      anime = anime.filter((a) => a.releaseYear === year);
    }
    if (season && season !== 'All') {
      anime = anime.filter((a) => a.season === season);
    }
    if (type && type !== 'All') {
      anime = anime.filter((a) => a.contentType === type);
    }
    if (language && language !== 'All') {
      anime = anime.filter(
        (a) =>
          a.availableAudio.includes(language as 'Hindi' | 'English' | 'Japanese') ||
          a.availableSubtitles.includes(language as 'Hindi' | 'English' | 'Japanese')
      );
    }

    if (sort === 'alphabetical') {
      anime.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sort === 'rating') {
      anime.sort((a, b) => b.rating - a.rating);
    } else if (sort === 'newest') {
      anime.sort((a, b) => b.releaseYear - a.releaseYear || a.popularityRank - b.popularityRank);
    } else {
      anime.sort((a, b) => a.popularityRank - b.popularityRank);
    }

    res.json({
      anime,
      manga: bundle.manga,
      genres: bundle.genres,
      characters: bundle.characters,
      schedule: bundle.schedule,
      providers: SAMPLE_MEDIA_PROVIDERS,
      notifications: liveNotifications.slice(0, 20),
      source: bundle.source,
    });
  });

  // Single anime details (supports live on-demand AniList IDs)
  app.get('/api/anime/:id', async (req, res) => {
    const rawId = String(req.params.id || '').slice(0, 80);
    const item = await getAnimeById(rawId);
    if (!item) {
      res.status(404).json({ error: 'Anime not found' });
      return;
    }
    const bundle = await getLiveCatalog();
    const related = bundle.anime.filter((a) => item.relatedIds.includes(a.id));
    const provider = SAMPLE_MEDIA_PROVIDERS.find((p) => p.id === item.providerId) ?? null;
    res.json({ anime: item, related, provider });
  });

  // Single manga details (supports live on-demand AniList IDs)
  app.get('/api/manga/:id', async (req, res) => {
    const rawId = String(req.params.id || '').slice(0, 80);
    const item = await getMangaById(rawId);
    if (!item) {
      res.status(404).json({ error: 'Manga not found' });
      return;
    }
    const provider = SAMPLE_MEDIA_PROVIDERS.find((p) => p.id === item.providerId) ?? null;
    res.json({ manga: item, provider });
  });

  // Global unified search across live AniList + cached Anime, Movies, Manga, Characters, Genres
  app.get('/api/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const q = rawQ.toLowerCase().slice(0, 80);
    const bundle = await getLiveCatalog();

    if (!q) {
      res.json({
        query: '',
        anime: bundle.anime.filter((a) => a.isTrending && a.contentType !== 'Movie').slice(0, 6),
        movies: bundle.anime.filter((a) => a.contentType === 'Movie' || a.contentType === 'OVA').slice(0, 4),
        manga: bundle.manga.slice(0, 4),
        characters: bundle.characters.slice(0, 4),
        genres: bundle.genres.slice(0, 8),
      });
      return;
    }

    const localAnime = bundle.anime.filter(
      (a) =>
        a.contentType !== 'Movie' &&
        (a.title.toLowerCase().includes(q) ||
          a.titleHi.toLowerCase().includes(q) ||
          a.nativeTitle.toLowerCase().includes(q) ||
          a.alternativeTitles.some((t) => t.toLowerCase().includes(q)) ||
          a.genres.some((g) => g.toLowerCase().includes(q)) ||
          a.studio.toLowerCase().includes(q))
    );

    const localMovies = bundle.anime.filter(
      (a) =>
        a.contentType === 'Movie' &&
        (a.title.toLowerCase().includes(q) ||
          a.titleHi.toLowerCase().includes(q) ||
          a.genres.some((g) => g.toLowerCase().includes(q)))
    );

    const localManga = bundle.manga.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.titleHi.toLowerCase().includes(q) ||
        m.author.toLowerCase().includes(q) ||
        m.genres.some((g) => g.toLowerCase().includes(q))
    );

    // Augment with live AniList GraphQL search so users can discover any real anime/manga
    const live = await searchAniListLive(rawQ);
    const mergeById = <T extends { id: string }>(first: T[], second: T[]) => {
      const map = new Map<string, T>();
      for (const item of first) map.set(item.id, item);
      for (const item of second) {
        if (!map.has(item.id)) map.set(item.id, item);
      }
      return Array.from(map.values());
    };

    const characterMatches = bundle.characters.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.nativeName.toLowerCase().includes(q) ||
        c.mediaTitle.toLowerCase().includes(q)
    );

    const genreMatches = bundle.genres.filter((g) => g.toLowerCase().includes(q));

    res.json({
      query: rawQ,
      anime: mergeById(localAnime, live.anime).slice(0, 8),
      movies: mergeById(localMovies, live.movies).slice(0, 6),
      manga: mergeById(localManga, live.manga).slice(0, 6),
      characters: characterMatches.slice(0, 6),
      genres: genreMatches,
    });
  });

  // Weekly release schedule
  app.get('/api/schedule', async (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=120');
    const bundle = await getLiveCatalog();
    res.json({ schedule: bundle.schedule });
  });

  // Smart Recommendations endpoint
  app.post('/api/recommendations', async (req, res) => {
    const parsed = recommendationSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid recommendation payload' });
      return;
    }
    const bundle = await getLiveCatalog();
    const { favoriteGenres, watchedAnimeIds, preferredAudio } = parsed.data;
    const genreSet = new Set(favoriteGenres);
    const watchedSet = new Set(watchedAnimeIds);

    const scored = bundle.anime
      .map((item) => {
        let score = item.rating * 10;
        const matchingGenres = item.genres.filter((g) => genreSet.has(g)).length;
        score += matchingGenres * 18;
        if (item.availableAudio.includes(preferredAudio)) {
          score += 12;
        }
        if (!watchedSet.has(item.id)) {
          score += 8;
        }
        return { item, score, matchingGenres };
      })
      .sort((a, b) => b.score - a.score);

    res.json({
      recommendations: scored.slice(0, 6).map((s) => ({
        anime: s.item,
        reason:
          s.matchingGenres > 0
            ? `Matches your ${s.item.genres.filter((g) => genreSet.has(g)).join(' & ')} taste`
            : `Available in ${preferredAudio} audio`,
      })),
    });
  });

  // Watch Together REST endpoints
  app.get('/api/watch-together/rooms', (_req, res) => {
    const list = Array.from(rooms.values()).map((r) => ({
      roomId: r.roomId,
      roomName: r.roomName,
      animeId: r.animeId,
      episodeId: r.episodeId,
      participantCount: r.sockets.size,
      isPlaying: r.isPlaying,
    }));
    res.json({ rooms: list });
  });

  app.post('/api/watch-together/rooms', async (req, res) => {
    const parsed = createRoomSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid room details' });
      return;
    }
    const { roomName, animeId, episodeId } = parsed.data;
    const anime = await getAnimeById(animeId);
    if (!anime) {
      res.status(404).json({ error: 'Selected anime not found' });
      return;
    }
    const roomId = generateRoomCode();
    const room: ServerRoom = {
      roomId,
      roomName,
      animeId,
      episodeId,
      isPlaying: false,
      currentTime: 0,
      playbackRate: 1,
      participants: [],
      messages: [
        {
          id: `sys-${Date.now()}`,
          senderName: 'Nexoma Host',
          text: `Room "${roomName}" created. Share code ${roomId} to watch in sync.`,
          timestamp: Date.now(),
        },
      ],
      sockets: new Map(),
      createdAt: Date.now(),
    };
    rooms.set(roomId, room);
    res.status(201).json({ room: serializeRoom(room) });
  });

  app.get('/api/watch-together/rooms/:roomId', (req, res) => {
    const room = rooms.get(req.params.roomId.toUpperCase());
    if (!room) {
      res.status(404).json({ error: 'Watch Together room not found' });
      return;
    }
    res.json({ room: serializeRoom(room) });
  });

  // Live episode notification broadcast (verified admin only)
  app.post('/api/notifications/broadcast', async (req, res) => {
    const allowed = await verifyAdminBearer(req.headers.authorization);
    if (!allowed) {
      res.status(403).json({ error: 'Verified administrator sign-in required.' });
      return;
    }
    const parsed = broadcastNotifSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid notification payload' });
      return;
    }
    const notif: PlatformNotification = {
      id: `notif-${Date.now()}`,
      title: parsed.data.title,
      titleHi: parsed.data.titleHi || parsed.data.title,
      message: parsed.data.message,
      animeId: parsed.data.animeId,
      mangaId: parsed.data.mangaId,
      kind: parsed.data.kind,
      createdAt: Date.now(),
      read: false,
    };
    liveNotifications.unshift(notif);
    if (liveNotifications.length > 30) liveNotifications.pop();

    const payload = JSON.stringify({ type: 'notification:live', notification: notif });
    for (const sock of allSockets) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(payload);
      }
    }
    res.status(201).json({ notification: notif });
  });

  const server = http.createServer(app);

  // Real-time WebSocket Server for Watch Together & Live Notifications
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    allSockets.add(ws);
    let activeRoom: ServerRoom | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as Record<string, unknown>;
        const type = typeof msg.type === 'string' ? msg.type : '';

        if (type === 'room:join') {
          const roomId = typeof msg.roomId === 'string' ? msg.roomId.toUpperCase().slice(0, 20) : '';
          const userName = typeof msg.userName === 'string' ? msg.userName.trim().slice(0, 40) : 'Viewer';
          const avatarId = typeof msg.avatarId === 'string' ? msg.avatarId.slice(0, 20) : 'aurora';
          const participantId =
            typeof msg.participantId === 'string' ? msg.participantId.slice(0, 64) : `p-${Date.now()}`;

          const room = rooms.get(roomId);
          if (!room) {
            ws.send(JSON.stringify({ type: 'room:error', error: 'Room code not found.' }));
            return;
          }

          if (activeRoom && activeRoom !== room) {
            activeRoom.sockets.delete(ws);
            broadcastToRoom(activeRoom, {
              type: 'presence:updated',
              participants: Array.from(activeRoom.sockets.values()),
            });
          }

          const participant: WatchTogetherParticipant = {
            id: participantId,
            name: userName || 'Viewer',
            isHost: room.sockets.size === 0,
            avatarId,
          };

          room.sockets.set(ws, participant);
          activeRoom = room;

          ws.send(JSON.stringify({ type: 'room:state', room: serializeRoom(room) }));
          broadcastToRoom(
            room,
            {
              type: 'presence:updated',
              participants: Array.from(room.sockets.values()),
            },
            ws
          );
          return;
        }

        if (!activeRoom) return;

        if (type === 'playback:sync') {
          if (typeof msg.isPlaying === 'boolean') activeRoom.isPlaying = msg.isPlaying;
          if (typeof msg.currentTime === 'number' && Number.isFinite(msg.currentTime) && msg.currentTime >= 0) {
            activeRoom.currentTime = msg.currentTime;
          }
          if (
            typeof msg.playbackRate === 'number' &&
            msg.playbackRate >= 0.5 &&
            msg.playbackRate <= 2
          ) {
            activeRoom.playbackRate = msg.playbackRate;
          }
          if (typeof msg.animeId === 'string' && msg.animeId.length <= 80) {
            activeRoom.animeId = msg.animeId;
          }
          if (typeof msg.episodeId === 'string' && msg.episodeId.length <= 100) {
            activeRoom.episodeId = msg.episodeId;
          }

          broadcastToRoom(activeRoom, {
            type: 'playback:updated',
            isPlaying: activeRoom.isPlaying,
            currentTime: activeRoom.currentTime,
            playbackRate: activeRoom.playbackRate,
            animeId: activeRoom.animeId,
            episodeId: activeRoom.episodeId,
            actorName: activeRoom.sockets.get(ws)?.name ?? 'Viewer',
          });
          return;
        }

        if (type === 'chat:message') {
          const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 300) : '';
          const msgId = typeof msg.id === 'string' ? msg.id.slice(0, 64) : `msg-${Date.now()}`;
          if (!text) return;
          // Idempotent guard against duplicate message IDs
          if (activeRoom.messages.some((m) => m.id === msgId)) return;

          const sender = activeRoom.sockets.get(ws)?.name ?? 'Viewer';
          const chatMessage: WatchTogetherMessage = {
            id: msgId,
            senderName: sender,
            text,
            timestamp: Date.now(),
          };
          activeRoom.messages.push(chatMessage);
          if (activeRoom.messages.length > 60) {
            activeRoom.messages = activeRoom.messages.slice(-60);
          }
          broadcastToRoom(activeRoom, { type: 'chat:received', message: chatMessage });
          return;
        }

        if (type === 'room:leave') {
          activeRoom.sockets.delete(ws);
          broadcastToRoom(activeRoom, {
            type: 'presence:updated',
            participants: Array.from(activeRoom.sockets.values()),
          });
          activeRoom = null;
        }
      } catch {
        // Ignore malformed websocket frames cleanly
      }
    });

    ws.on('close', () => {
      allSockets.delete(ws);
      if (activeRoom) {
        activeRoom.sockets.delete(ws);
        broadcastToRoom(activeRoom, {
          type: 'presence:updated',
          participants: Array.from(activeRoom.sockets.values()),
        });
        activeRoom = null;
      }
    });
  });

  // Vite dev middleware or production static build
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Nexoma Anime server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Nexoma Anime server:', err);
  process.exit(1);
});
