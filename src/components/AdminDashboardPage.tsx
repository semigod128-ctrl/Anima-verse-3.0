import React, { useMemo, useState } from 'react';
import { BarChart3, BellRing, BookOpen, Film, Globe, Lock, Plus, Shield, Star } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { AnimeItem, MangaItem, MediaProvider } from '../types/index.ts';

export const AdminDashboardPage: React.FC = () => {
  const {
    user,
    isAdmin,
    signInWithGoogle,
    animeCatalog,
    mangaCatalog,
    genres,
    providers,
    adminUpsertAnime,
    adminToggleAnimeFeatured,
    adminUpsertManga,
    adminUpsertProvider,
    adminAddGenre,
    adminBroadcastNotification,
  } = useApp();

  const [tab, setTab] = useState<'analytics' | 'anime' | 'manga' | 'providers' | 'alerts'>('analytics');

  // New Anime Form
  const [animeTitle, setAnimeTitle] = useState('');
  const [animeTitleHi, setAnimeTitleHi] = useState('');
  const [animeStudio, setAnimeStudio] = useState('MAPPA');
  const [animeYear, setAnimeYear] = useState(2026);
  const [animeGenre, setAnimeGenre] = useState('Action');

  // New Manga Form
  const [mangaTitle, setMangaTitle] = useState('');
  const [mangaAuthor, setMangaAuthor] = useState('Eiichiro Oda');
  const [mangaGenre, setMangaGenre] = useState('Fantasy');

  // New Genre
  const [newGenreName, setNewGenreName] = useState('');

  // Broadcast Alert
  const [alertTitle, setAlertTitle] = useState('New Simulcast Episode Live');
  const [alertTitleHi, setAlertTitleHi] = useState('नया साइमलकास्ट एपिसोड उपलब्ध');
  const [alertMessage, setAlertMessage] = useState(
    'Solo Leveling latest episode is now streaming in Hindi, English & Japanese.'
  );
  const [alertAnimeId, setAlertAnimeId] = useState(animeCatalog[0]?.id ?? '');
  const [sendingAlert, setSendingAlert] = useState(false);

  // Provider Form
  const [provName, setProvName] = useState('');
  const [provRegion, setProvRegion] = useState('India & South Asia');
  const [provUrl, setProvUrl] = useState('https://partner-api.example.com/v1');

  const languageMetrics = useMemo(() => {
    const counts = { Hindi: 0, English: 0, Japanese: 0 };
    for (const a of animeCatalog) {
      if (a.availableAudio.includes('Hindi')) counts.Hindi++;
      if (a.availableAudio.includes('English')) counts.English++;
      if (a.availableAudio.includes('Japanese')) counts.Japanese++;
    }
    return counts;
  }, [animeCatalog]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#8B5CF6]/15 text-[#8B5CF6] flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-white">
          Administrator Access Required
        </h1>
        <p className="text-sm text-slate-600 dark:text-[#9CA3AF] leading-relaxed">
          The Nexoma Admin Dashboard is restricted to verified platform administrators. Sign in with an authorized administrator Google account to manage catalog metadata, providers, and live release alerts.
        </p>
        {!user && (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
          >
            Sign In with Google
          </button>
        )}
      </div>
    );
  }

  const handleCreateAnime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!animeTitle.trim()) return;
    const id = `anime-${Date.now()}`;
    const item: AnimeItem = {
      id,
      slug: id,
      title: animeTitle.trim(),
      titleHi: animeTitleHi.trim() || animeTitle.trim(),
      nativeTitle: animeTitle.trim(),
      alternativeTitles: [],
      synopsis: 'Authorized licensed partner release added through the Nexoma Admin Console.',
      synopsisHi: 'नेक्सोमा एडमिन कंसोल द्वारा जोड़ी गई अधिकृत लाइसेंस्ड श्रृंखला।',
      bannerImage: animeCatalog[0]?.bannerImage ?? '',
      posterImage: animeCatalog[0]?.posterImage ?? '',
      accentGradient: 'from-[#8B5CF6]/40 via-[#111522] to-[#06B6D4]/30',
      genres: [animeGenre],
      releaseYear: Number(animeYear) || 2026,
      season: 'Spring',
      studio: animeStudio.trim() || 'Partner Studio',
      contentType: 'TV Series',
      contentRating: 'PG-13',
      rating: 8.8,
      popularityRank: animeCatalog.length + 1,
      totalEpisodes: 1,
      availableAudio: ['Hindi', 'English', 'Japanese'],
      availableSubtitles: ['English', 'Hindi', 'Japanese'],
      isFeatured: false,
      isTrending: true,
      isRecentlyAdded: true,
      approvalStatus: 'approved',
      providerId: providers[0]?.id ?? 'prov-anilist-live',
      trailerTagline: 'Licensed Multi-Language Stream',
      seasons: [{ number: 1, title: 'Season 1', year: Number(animeYear) || 2026, episodeCount: 1 }],
      episodes: [
        {
          id: `${id}-ep-1`,
          animeId: id,
          seasonNumber: 1,
          number: 1,
          title: 'Episode 1: Opening Horizon',
          titleHi: 'एपिसोड 1: नई शुरुआत',
          synopsis: 'Premiere episode delivered by licensed simulcast partner.',
          durationSeconds: 1440,
          releaseDate: new Date().toISOString().slice(0, 10),
          thumbnail: animeCatalog[0]?.bannerImage ?? '',
          availableAudio: ['Hindi', 'English', 'Japanese'],
          availableSubtitles: ['English', 'Hindi', 'Japanese'],
          streams: [
            { quality: '1080p', bitrateMbps: 6.2 },
            { quality: '720p', bitrateMbps: 3.1 },
          ],
          providerId: providers[0]?.id ?? 'prov-anilist-live',
        },
      ],
      relatedIds: [],
    };
    await adminUpsertAnime(item);
    setAnimeTitle('');
    setAnimeTitleHi('');
  };

  const handleCreateManga = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mangaTitle.trim()) return;
    const id = `manga-${Date.now()}`;
    const fallbackCover = mangaCatalog[0]?.coverImage ?? '';
    const item: MangaItem = {
      id,
      slug: id,
      title: mangaTitle.trim(),
      titleHi: mangaTitle.trim(),
      nativeTitle: mangaTitle.trim(),
      author: mangaAuthor.trim() || 'Partner Author',
      artist: mangaAuthor.trim() || 'Partner Artist',
      synopsis: 'Authorized digital manga release added via Nexoma Admin Console.',
      synopsisHi: 'नेक्सोमा एडमिन द्वारा जोड़ा गया अधिकृत डिजिटल मंगा।',
      coverImage: fallbackCover,
      accentGradient: 'from-[#8B5CF6]/40 via-[#111522] to-[#06B6D4]/30',
      genres: [mangaGenre],
      releaseYear: 2026,
      status: 'Ongoing',
      rating: 8.9,
      popularityRank: mangaCatalog.length + 1,
      isPopular: true,
      isRecentlyUpdated: true,
      approvalStatus: 'approved',
      providerId: 'prov-mangaplus-digital',
      chapters: [
        {
          id: `${id}-ch-1`,
          mangaId: id,
          number: 1,
          title: 'First Stroke',
          titleHi: 'प्रथम अध्याय',
          releaseDate: new Date().toISOString().slice(0, 10),
          pageCount: 2,
          availableLanguages: ['English', 'Hindi'],
          pages: [
            {
              pageNumber: 1,
              coverImage: fallbackCover,
              panels: [
                {
                  id: `${id}-p1`,
                  layout: 'dramatic',
                  artTint: 'from-slate-900 to-zinc-950',
                  sceneLabel: 'Opening Chapter Cover',
                  speaker: 'Narrator',
                  dialogueEn: 'A new serialized journey begins under the northern pines.',
                  dialogueHi: 'उत्तरी देवदार के वनों में एक नई यात्रा प्रारंभ होती है।',
                },
              ],
            },
            {
              pageNumber: 2,
              panels: [
                {
                  id: `${id}-p2`,
                  layout: 'wide',
                  artTint: 'from-indigo-950 to-slate-950',
                  sceneLabel: 'Establishing panel',
                  speaker: 'Protagonist',
                  dialogueEn: 'Turn the page—every line leads closer to the horizon.',
                  dialogueHi: 'पन्ना पलटो—हर रेखा क्षितिज के और करीब ले जाती है।',
                },
              ],
            },
          ],
        },
      ],
    };
    await adminUpsertManga(item);
    setMangaTitle('');
  };

  const handleAddProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!provName.trim() || !provUrl.trim()) return;
    const provider: MediaProvider = {
      id: `prov-${Date.now()}`,
      name: provName.trim(),
      region: provRegion.trim() || 'Global',
      apiBaseUrl: provUrl.trim(),
      status: 'sandbox',
      supportedLanguages: ['Hindi', 'English', 'Japanese'],
      maxQuality: '1080p',
      licenseType: 'Simulcast + Dub',
      catalogCount: 0,
    };
    await adminUpsertProvider(provider);
    setProvName('');
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingAlert(true);
    try {
      await adminBroadcastNotification({
        title: alertTitle,
        titleHi: alertTitleHi,
        message: alertMessage,
        animeId: alertAnimeId || undefined,
        kind: 'episode',
      });
    } finally {
      setSendingAlert(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10 pb-20 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Shield className="w-7 h-7 text-[#06B6D4]" />
            Nexoma Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#9CA3AF]">
            Signed in as verified administrator ({user.email}). Changes persist to Firestore and update live users.
          </p>
        </div>
      </div>

      {/* Admin Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-white/10">
        {(
          [
            ['analytics', 'Analytics', BarChart3],
            ['anime', 'Anime & Featured', Film],
            ['manga', 'Manga & Genres', BookOpen],
            ['providers', 'Media Providers', Globe],
            ['alerts', 'Live Release Alerts', BellRing],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              tab === id
                ? 'bg-[#8B5CF6] text-white'
                : 'text-slate-600 dark:text-[#9CA3AF] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB: ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Licensed Anime', value: animeCatalog.length },
              { label: 'Licensed Manga', value: mangaCatalog.length },
              { label: 'Active Providers', value: providers.filter((p) => p.status === 'active').length },
              { label: 'Catalog Genres', value: genres.length },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="p-5 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8"
              >
                <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">{kpi.label}</p>
                <p className="mt-2 text-3xl font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-6 space-y-4">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
              Audio Track Coverage Across Catalog
            </h2>
            <div className="space-y-4">
              {(['Hindi', 'English', 'Japanese'] as const).map((lang) => {
                const count = languageMetrics[lang];
                const pct = Math.round((count / Math.max(1, animeCatalog.length)) * 100);
                return (
                  <div key={lang} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-slate-700 dark:text-slate-200">{lang} Audio</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-[#9CA3AF]">
                        {count} / {animeCatalog.length} titles ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-white/8 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB: ANIME MANAGEMENT */}
      {tab === 'anime' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateAnime}
            className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-5 space-y-3.5"
          >
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
              Add Licensed Anime
            </h2>
            <input
              type="text"
              required
              value={animeTitle}
              onChange={(e) => setAnimeTitle(e.target.value)}
              placeholder="English Title"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={animeTitleHi}
              onChange={(e) => setAnimeTitleHi(e.target.value)}
              placeholder="Hindi Title (optional)"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={animeStudio}
              onChange={(e) => setAnimeStudio(e.target.value)}
              placeholder="Animation Studio"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min={1980}
                max={2035}
                value={animeYear}
                onChange={(e) => setAnimeYear(Number(e.target.value))}
                className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm font-mono text-slate-900 dark:text-white"
              />
              <select
                value={animeGenre}
                onChange={(e) => setAnimeGenre(e.target.value)}
                className="h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              >
                {genres.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
            >
              Publish to Catalog
            </button>
          </form>

          <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-[#9CA3AF]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Title</th>
                    <th className="py-3 px-4 font-semibold">Studio</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Hero Banner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/6">
                  {animeCatalog.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                        {a.title}
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-[#9CA3AF]">{a.studio}</td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Approval status for ${a.title}`}
                          value={a.approvalStatus}
                          onChange={(e) =>
                            void adminUpsertAnime({
                              ...a,
                              approvalStatus: e.target.value as AnimeItem['approvalStatus'],
                            })
                          }
                          className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#090B12] text-xs font-medium text-slate-800 dark:text-slate-200"
                        >
                          <option value="approved">Approved</option>
                          <option value="pending">Pending</option>
                          <option value="draft">Draft</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void adminToggleAnimeFeatured(a.id)}
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                            a.isFeatured
                              ? 'bg-[#8B5CF6] text-white'
                              : 'bg-slate-100 dark:bg-white/8 text-slate-600 dark:text-[#9CA3AF]'
                          }`}
                        >
                          <Star className="w-3 h-3" />
                          <span>{a.isFeatured ? 'Featured' : 'Feature'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MANGA & GENRES */}
      {tab === 'manga' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={handleCreateManga}
              className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-5 space-y-3.5"
            >
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
                Add Licensed Manga
              </h2>
              <input
                type="text"
                required
                value={mangaTitle}
                onChange={(e) => setMangaTitle(e.target.value)}
                placeholder="Manga Title"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={mangaAuthor}
                onChange={(e) => setMangaAuthor(e.target.value)}
                placeholder="Author / Artist"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              />
              <select
                value={mangaGenre}
                onChange={(e) => setMangaGenre(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              >
                {genres.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#06B6D4] hover:bg-[#0891B2] text-[#090B12] text-sm font-semibold cursor-pointer"
              >
                Add Manga Title
              </button>
            </form>

            <div className="rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-5 space-y-3">
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
                Genre Management
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newGenreName}
                  onChange={(e) => setNewGenreName(e.target.value)}
                  placeholder="Add new genre (e.g. Cyberpunk)"
                  className="flex-1 h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    adminAddGenre(newGenreName);
                    setNewGenreName('');
                  }}
                  className="px-4 rounded-xl bg-[#8B5CF6] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#9CA3AF] leading-relaxed">
                Active genres: {genres.join(' · ')}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 divide-y divide-slate-100 dark:divide-white/6">
            {mangaCatalog.map((m) => (
              <div key={m.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{m.title}</p>
                  <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">
                    {m.author} · {m.chapters.length} chapters · {m.genres.join(', ')}
                  </p>
                </div>
                <span className="text-xs font-mono text-[#0891B2] dark:text-[#06B6D4]">
                  {m.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: MEDIA PROVIDERS */}
      {tab === 'providers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddProvider}
            className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-5 space-y-3.5"
          >
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
              Register Licensed Provider
            </h2>
            <input
              type="text"
              required
              value={provName}
              onChange={(e) => setProvName(e.target.value)}
              placeholder="Partner Name"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              required
              value={provRegion}
              onChange={(e) => setProvRegion(e.target.value)}
              placeholder="Licensed Territory"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="url"
              required
              value={provUrl}
              onChange={(e) => setProvUrl(e.target.value)}
              placeholder="https://api.licensed-partner.example/v1"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
            >
              Save Provider
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {providers.map((p) => (
              <div
                key={p.id}
                className="p-5 rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{p.name}</p>
                  <p className="text-xs font-mono text-slate-500 dark:text-[#9CA3AF] truncate mt-0.5">
                    {p.apiBaseUrl}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#9CA3AF] mt-1">
                    {p.region} · {p.licenseType} · Max {p.maxQuality}
                  </p>
                </div>
                <select
                  aria-label={`Provider status for ${p.name}`}
                  value={p.status}
                  onChange={(e) =>
                    void adminUpsertProvider({
                      ...p,
                      status: e.target.value as MediaProvider['status'],
                    })
                  }
                  className="h-9 px-3 rounded-xl bg-slate-100 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="active">Active</option>
                  <option value="sandbox">Sandbox</option>
                  <option value="paused">Paused</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: LIVE RELEASE ALERTS */}
      {tab === 'alerts' && (
        <form
          onSubmit={handleBroadcast}
          className="max-w-2xl rounded-2xl bg-white dark:bg-[#111522] border border-slate-200 dark:border-white/8 p-6 space-y-4"
        >
          <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
            Push Live Episode Release Notification
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#9CA3AF]">
            Broadcasts immediately over WebSockets to all connected viewers and saves the announcement to Firestore.
          </p>
          <input
            type="text"
            required
            maxLength={100}
            value={alertTitle}
            onChange={(e) => setAlertTitle(e.target.value)}
            placeholder="Notification Title (English)"
            className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
          />
          <input
            type="text"
            required
            maxLength={120}
            value={alertTitleHi}
            onChange={(e) => setAlertTitleHi(e.target.value)}
            placeholder="Notification Title (Hindi)"
            className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
          />
          <select
            value={alertAnimeId}
            onChange={(e) => setAlertAnimeId(e.target.value)}
            className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
          >
            {animeCatalog.map((a) => (
              <option key={a.id} value={a.id}>
                Link to: {a.title}
              </option>
            ))}
          </select>
          <textarea
            rows={3}
            required
            maxLength={280}
            value={alertMessage}
            onChange={(e) => setAlertMessage(e.target.value)}
            placeholder="Announcement message..."
            className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-[#090B12] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={sendingAlert}
            className="px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {sendingAlert ? 'Broadcasting...' : 'Broadcast Live Notification'}
          </button>
        </form>
      )}
    </div>
  );
};
