import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Plus, Radio, Send, Users } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { WatchTogetherMessage, WatchTogetherParticipant, WatchTogetherRoomState } from '../types/index.ts';
import { VideoPlayerPage } from './VideoPlayerPage.tsx';

interface WatchTogetherPageProps {
  initialRoomId?: string;
  initialAnimeId?: string;
  initialEpisodeId?: string;
}

export const WatchTogetherPage: React.FC<WatchTogetherPageProps> = ({
  initialRoomId,
  initialAnimeId,
  initialEpisodeId,
}) => {
  const { animeCatalog, activeProfile, user, showToast } = useApp();

  const [activeRoom, setActiveRoom] = useState<WatchTogetherRoomState | null>(null);
  const [joinCode, setJoinCode] = useState(initialRoomId || 'NX-AURORA');
  const [newRoomName, setNewRoomName] = useState('Friday Anime Night');
  const [selectedAnimeId, setSelectedAnimeId] = useState(
    initialAnimeId || animeCatalog[0]?.id || 'anilist-151807'
  );
  const [chatInput, setChatInput] = useState('');
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<
    Array<{ roomId: string; roomName: string; animeId: string; participantCount: number }>
  >([]);

  const wsRef = useRef<WebSocket | null>(null);
  const participantIdRef = useRef<string>(`p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);

  const viewerName = user?.displayName || activeProfile.name || 'Viewer';

  const loadRooms = useCallback(() => {
    fetch('/api/watch-together/rooms')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.rooms) setPublicRooms(data.rooms);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const connectToRoom = useCallback(
    (code: string) => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) return;
      setRoomError(null);
      wsRef.current?.close();
      setWsStatus('connecting');

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsStatus('connected');
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomId: cleanCode,
            userName: viewerName,
            avatarId: activeProfile.avatarId,
            participantId: participantIdRef.current,
          })
        );
      };

      ws.onmessage = (evt) => {
        try {
          const payload = JSON.parse(String(evt.data)) as {
            type?: string;
            room?: WatchTogetherRoomState;
            error?: string;
            isPlaying?: boolean;
            currentTime?: number;
            playbackRate?: number;
            animeId?: string;
            episodeId?: string;
            actorName?: string;
            participants?: WatchTogetherParticipant[];
            message?: WatchTogetherMessage;
          };

          if (payload.type === 'room:error') {
            setRoomError(payload.error || 'Could not join room.');
            setActiveRoom(null);
            return;
          }

          if (payload.type === 'room:state' && payload.room) {
            setActiveRoom(payload.room);
            return;
          }

          if (payload.type === 'presence:updated' && payload.participants) {
            setActiveRoom((prev) =>
              prev ? { ...prev, participants: payload.participants! } : prev
            );
            return;
          }

          if (payload.type === 'playback:updated') {
            setActiveRoom((prev) =>
              prev
                ? {
                    ...prev,
                    isPlaying: payload.isPlaying ?? prev.isPlaying,
                    currentTime: payload.currentTime ?? prev.currentTime,
                    playbackRate: payload.playbackRate ?? prev.playbackRate,
                    animeId: payload.animeId ?? prev.animeId,
                    episodeId: payload.episodeId ?? prev.episodeId,
                  }
                : prev
            );
            return;
          }

          if (payload.type === 'chat:received' && payload.message) {
            const incoming = payload.message;
            setActiveRoom((prev) => {
              if (!prev) return prev;
              if (prev.messages.some((m) => m.id === incoming.id)) return prev;
              return { ...prev, messages: [...prev.messages, incoming].slice(-60) };
            });
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        setWsStatus('disconnected');
      };
    },
    [viewerName, activeProfile.avatarId]
  );

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoomError(null);
    const anime = animeCatalog.find((a) => a.id === selectedAnimeId) ?? animeCatalog[0];
    const epId =
      initialEpisodeId && anime.episodes.some((ep) => ep.id === initialEpisodeId)
        ? initialEpisodeId
        : anime.episodes[0]?.id ?? `${anime.id}-ep-1`;

    try {
      const res = await fetch('/api/watch-together/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomName: newRoomName.trim() || 'Nexoma Watch Party',
          animeId: anime.id,
          episodeId: epId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRoomError(data.error || 'Could not create room.');
        return;
      }
      setJoinCode(data.room.roomId);
      connectToRoom(data.room.roomId);
      loadRooms();
    } catch {
      setRoomError('Network error while creating room.');
    }
  };

  const emitSync = useCallback(
    (patch: {
      isPlaying?: boolean;
      currentTime?: number;
      playbackRate?: number;
      animeId?: string;
      episodeId?: string;
    }) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'playback:sync', ...patch }));
      }
    },
    []
  );

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'chat:message',
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text,
      })
    );
    setChatInput('');
  };

  const currentAnime = useMemo(
    () => animeCatalog.find((a) => a.id === activeRoom?.animeId) ?? animeCatalog[0],
    [animeCatalog, activeRoom?.animeId]
  );

  if (!activeRoom) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-20 space-y-10">
        <div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-900 dark:text-white">
            Watch Together
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-[#9CA3AF]">
            Synchronized viewing rooms over live WebSockets. Play, pause, seek, and chat together using licensed streams.
          </p>
        </div>

        {roomError && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-600 dark:text-rose-300">
            {roomError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create Room */}
          <form
            onSubmit={handleCreateRoom}
            className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-6 space-y-4"
          >
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              Create a Synchronized Room
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-[#9CA3AF] mb-1.5">
                Room Name
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-[#9CA3AF] mb-1.5">
                Licensed Anime Title
              </label>
              <select
                value={selectedAnimeId}
                onChange={(e) => setSelectedAnimeId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#8B5CF6]"
              >
                {animeCatalog.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.availableAudio.join('/')})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create & Enter Room</span>
            </button>
          </form>

          {/* Join Existing Room */}
          <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-6 space-y-5">
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
              Join by Room Code
            </h2>
            <div className="flex gap-2.5">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="NX-AURORA"
                className="flex-1 h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:border-[#06B6D4]"
              />
              <button
                type="button"
                onClick={() => connectToRoom(joinCode)}
                className="px-5 py-2.5 rounded-xl bg-[#06B6D4] hover:bg-[#0891B2] text-[#090B12] text-sm font-semibold transition-colors cursor-pointer"
              >
                Join Room
              </button>
            </div>

            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-[#9CA3AF]">
                Active Rooms
              </p>
              <div className="space-y-2">
                {publicRooms.map((r) => (
                  <button
                    key={r.roomId}
                    type="button"
                    onClick={() => connectToRoom(r.roomId)}
                    className="w-full flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-left transition-colors cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {r.roomName}
                      </p>
                      <p className="text-xs font-mono text-[#0891B2] dark:text-[#06B6D4]">
                        {r.roomId} · {r.participantCount} online
                      </p>
                    </div>
                    <span className="text-xs font-medium text-[#8B5CF6]">Enter</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20 space-y-5">
      {/* Room Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2.5">
            <Radio
              className={`w-4 h-4 ${
                wsStatus === 'connected' ? 'text-emerald-500' : 'text-amber-500'
              }`}
            />
            <h1 className="text-lg font-display font-bold text-slate-900 dark:text-white">
              {activeRoom.roomName}
            </h1>
            <span className="text-xs font-mono text-[#0891B2] dark:text-[#06B6D4]">
              {activeRoom.roomId}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">
            {wsStatus === 'connected' ? 'Live sync connected' : 'Reconnecting'} ·{' '}
            {activeRoom.participants.length} watching · {currentAnime.title}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Switch synced episode"
            value={activeRoom.episodeId}
            onChange={(e) => emitSync({ episodeId: e.target.value, currentTime: 0 })}
            className="h-9 px-3 rounded-xl bg-slate-100 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            {currentAnime.episodes.map((ep) => (
              <option key={ep.id} value={ep.id}>
                Ep {ep.number}: {ep.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(activeRoom.roomId);
              showToast(`Copied room code ${activeRoom.roomId}`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/8 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Code</span>
          </button>

          <button
            type="button"
            onClick={() => {
              wsRef.current?.send(JSON.stringify({ type: 'room:leave' }));
              wsRef.current?.close();
              setActiveRoom(null);
            }}
            className="px-3.5 py-2 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer"
          >
            Leave Room
          </button>
        </div>
      </div>

      {/* Synced Player + Live Room Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <VideoPlayerPage
            animeId={activeRoom.animeId}
            episodeId={activeRoom.episodeId}
            embedded
            syncState={{
              isPlaying: activeRoom.isPlaying,
              currentTime: activeRoom.currentTime,
              playbackRate: activeRoom.playbackRate,
            }}
            onSyncEmit={emitSync}
          />
        </div>

        <aside className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 flex flex-col h-[520px] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-white/8 flex items-center justify-between">
            <span className="text-sm font-display font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#06B6D4]" />
              Room Chat
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
              {activeRoom.participants.length} online
            </span>
          </div>

          {/* Connected Participants strip */}
          <div className="px-4 py-2 border-b border-slate-100 dark:border-white/6 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-[#9CA3AF]">
            {activeRoom.participants.map((p) => (
              <span key={p.id}>
                {p.name}
                {p.isHost ? ' (Host)' : ''}
              </span>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {activeRoom.messages.map((m) => (
              <div key={m.id} className="space-y-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-semibold text-[#7C3AED] dark:text-[#A78BFA]">
                    {m.senderName}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-snug break-words">
                  {m.text}
                </p>
              </div>
            ))}
          </div>

          {/* Send Message */}
          <form
            onSubmit={sendChat}
            className="p-3 border-t border-slate-200 dark:border-white/8 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={300}
              placeholder="Message the watch party..."
              className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#8B5CF6]"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="w-10 h-10 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
};
