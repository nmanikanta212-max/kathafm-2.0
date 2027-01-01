import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Compass,
  Film,
  Library,
  MessageSquare,
  Mic2,
  Play,
  Search,
} from 'lucide-react';
import { INITIAL_COMMENTS, INITIAL_POLLS, INITIAL_SHOWS } from './data/catalog';
import { audioEngine } from './lib/audioEngine';
import {
  ActiveTab,
  CommunityPoll,
  Episode,
  EpisodeComment,
  HistoryItem,
  Language,
  MixerLevels,
  SavedQuote,
  ScriptLine,
  Show,
  TwistChoice,
} from './types/katha';
import { CoverArt } from './components/CoverArt';
import { AudioPlayerDrawer } from './components/AudioPlayerDrawer';
import { CreatorStudio } from './components/CreatorStudio';
import { LibraryView } from './components/LibraryView';
import { CommunityView } from './components/CommunityView';
import { ReelsPreviewModal } from './components/ReelsPreviewModal';

const STORAGE_KEY = 'kathafm_state_v1';

interface PersistedState {
  coins: number;
  streakDays: number;
  lastClaimDate: string | null;
  history: HistoryItem[];
  downloadedEpisodeIds: string[];
  followingIds: string[];
  savedQuotes: SavedQuote[];
  unlockedEndings: string[];
  votedPolls: Record<string, string>;
  comments: EpisodeComment[];
  customShows: Show[];
  customEpisodesByShow: Record<string, Episode[]>;
}

function loadPersisted(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        coins: typeof parsed.coins === 'number' ? parsed.coins : 60,
        streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 3,
        lastClaimDate: parsed.lastClaimDate ?? null,
        history: Array.isArray(parsed.history) ? parsed.history : [],
        downloadedEpisodeIds: Array.isArray(parsed.downloadedEpisodeIds)
          ? parsed.downloadedEpisodeIds
          : [],
        followingIds: Array.isArray(parsed.followingIds)
          ? parsed.followingIds
          : ['shadow-heir', 'vinta-graha'],
        savedQuotes: Array.isArray(parsed.savedQuotes) ? parsed.savedQuotes : [],
        unlockedEndings: Array.isArray(parsed.unlockedEndings) ? parsed.unlockedEndings : [],
        votedPolls: parsed.votedPolls && typeof parsed.votedPolls === 'object' ? parsed.votedPolls : {},
        comments: Array.isArray(parsed.comments) ? parsed.comments : INITIAL_COMMENTS,
        customShows: Array.isArray(parsed.customShows) ? parsed.customShows : [],
        customEpisodesByShow:
          parsed.customEpisodesByShow && typeof parsed.customEpisodesByShow === 'object'
            ? parsed.customEpisodesByShow
            : {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    coins: 60,
    streakDays: 3,
    lastClaimDate: null,
    history: [],
    downloadedEpisodeIds: [],
    followingIds: ['shadow-heir', 'vinta-graha'],
    savedQuotes: [],
    unlockedEndings: [],
    votedPolls: {},
    comments: INITIAL_COMMENTS,
    customShows: [],
    customEpisodesByShow: {},
  };
}

export default function App() {
  const [persisted, setPersisted] = useState<PersistedState>(() => loadPersisted());
  const [polls, setPolls] = useState<CommunityPoll[]>(INITIAL_POLLS);
  const [activeTab, setActiveTab] = useState<ActiveTab>('discover');
  const [langFilter, setLangFilter] = useState<'all' | Language>('all');
  const [genreFilter, setGenreFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Player state
  const [playerShowId, setPlayerShowId] = useState<string | null>(null);
  const [playerEpisodeId, setPlayerEpisodeId] = useState<string | null>(null);
  const [activeLineIndex, setActiveLineIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPlayerExpanded, setIsPlayerExpanded] = useState(false);
  const [activeEndingId, setActiveEndingId] = useState<string | null>(null);
  const [reelsTarget, setReelsTarget] = useState<{ show: Show; episode: Episode } | null>(null);

  const [mixer, setMixer] = useState<MixerLevels>({
    voiceVolume: 0.9,
    bgmVolume: 0.35,
    sfxVolume: 0.65,
    playbackRate: 1,
  });

  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  };

  // Persist changes to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // ignore storage quota errors
    }
  }, [persisted]);

  // Combine built-in shows with creator-published shows & episodes
  const allShows = useMemo<Show[]>(() => {
    const merged = INITIAL_SHOWS.map((s) => {
      const extra = persisted.customEpisodesByShow[s.id] ?? [];
      if (extra.length === 0) return s;
      return {
        ...s,
        episodesCount: s.episodes.length + extra.length,
        episodes: [...s.episodes, ...extra],
      };
    });
    return [...persisted.customShows, ...merged];
  }, [persisted.customShows, persisted.customEpisodesByShow]);

  const genres = useMemo(() => {
    const set = new Set<string>(['All']);
    allShows.forEach((s) => set.add(s.genre));
    return Array.from(set);
  }, [allShows]);

  const filteredShows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allShows.filter((s) => {
      if (langFilter !== 'all' && s.language !== langFilter) return false;
      if (genreFilter !== 'All' && s.genre !== genreFilter) return false;
      if (
        q &&
        !`${s.title} ${s.subtitle} ${s.genre} ${s.synopsis}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allShows, langFilter, genreFilter, searchQuery]);

  const featuredShow = allShows[0];
  const playerShow = allShows.find((s) => s.id === playerShowId) ?? null;
  const playerEpisode =
    playerShow?.episodes.find((e) => e.id === playerEpisodeId) ?? null;

  const activeChoice = playerEpisode?.choices?.find((c) => c.id === activeEndingId);
  const displayedLines: ScriptLine[] = playerEpisode
    ? activeChoice
      ? [...playerEpisode.lines, ...activeChoice.endingLines]
      : playerEpisode.lines
    : [];

  // Keep Web Audio BGM in sync with playback & mixer slider
  useEffect(() => {
    if (isPlaying && playerEpisode) {
      audioEngine.startBgm(playerEpisode.mood, mixer.bgmVolume);
    } else {
      audioEngine.stopBgm();
    }
    return () => {
      audioEngine.stopBgm();
    };
  }, [isPlaying, playerEpisode?.id, playerEpisode?.mood]);

  useEffect(() => {
    audioEngine.setBgmVolume(mixer.bgmVolume);
  }, [mixer.bgmVolume]);

  // Speak current line automatically while playing
  useEffect(() => {
    if (!isPlaying || !playerShow || !playerEpisode) {
      audioEngine.stopSpeech();
      return;
    }

    const line = displayedLines[activeLineIndex];
    if (!line) {
      setIsPlaying(false);
      return;
    }

    if (line.sfx && line.sfx !== 'none') {
      audioEngine.playSfx(line.sfx, mixer.sfxVolume);
    }

    audioEngine.speakLine(
      line.text,
      playerShow.language,
      line.voiceProfile,
      mixer.voiceVolume,
      mixer.playbackRate,
      () => {
        if (!isPlayingRef.current) return;
        setActiveLineIndex((prev) => {
          if (prev + 1 < displayedLines.length) {
            return prev + 1;
          }
          setIsPlaying(false);
          return prev;
        });
      }
    );

    return () => {
      audioEngine.stopSpeech();
    };
  }, [
    isPlaying,
    activeLineIndex,
    playerShow?.id,
    playerEpisode?.id,
    activeEndingId,
    mixer.voiceVolume,
    mixer.playbackRate,
    mixer.sfxVolume,
  ]);

  // Update listening history whenever player moves
  useEffect(() => {
    if (!playerShow || !playerEpisode) return;
    setPersisted((prev) => {
      const rest = prev.history.filter(
        (h) => !(h.showId === playerShow.id && h.episodeId === playerEpisode.id)
      );
      return {
        ...prev,
        history: [
          {
            showId: playerShow.id,
            episodeId: playerEpisode.id,
            lineIndex: activeLineIndex,
            updatedAt: new Date().toISOString(),
          },
          ...rest,
        ].slice(0, 20),
      };
    });
  }, [playerShow?.id, playerEpisode?.id, activeLineIndex]);

  // Keyboard shortcuts when player is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!playerEpisode) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === 'ArrowRight') {
        setActiveLineIndex((i) => Math.min(displayedLines.length - 1, i + 1));
      } else if (e.code === 'ArrowLeft') {
        setActiveLineIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playerEpisode, displayedLines.length]);

  const savedQuoteTexts = useMemo(
    () => new Set(persisted.savedQuotes.map((q) => q.text)),
    [persisted.savedQuotes]
  );

  const todayKey = new Date().toISOString().slice(0, 10);
  const streakClaimedToday = persisted.lastClaimDate === todayKey;

  const openAndPlay = (showId: string, episodeId: string, lineIndex = 0, expand = true) => {
    setPlayerShowId(showId);
    setPlayerEpisodeId(episodeId);
    setActiveLineIndex(lineIndex);
    setActiveEndingId(null);
    setIsPlayerExpanded(expand);
    setIsPlaying(true);
  };

  const handleResumeTop = () => {
    const latest = persisted.history[0];
    if (latest) {
      openAndPlay(latest.showId, latest.episodeId, latest.lineIndex, true);
    } else if (featuredShow) {
      openAndPlay(featuredShow.id, featuredShow.episodes[0].id, 0, true);
    }
  };

  const handleToggleFollow = (showId: string) => {
    setPersisted((prev) => {
      const exists = prev.followingIds.includes(showId);
      return {
        ...prev,
        followingIds: exists
          ? prev.followingIds.filter((id) => id !== showId)
          : [...prev.followingIds, showId],
      };
    });
  };

  const handleSaveQuote = (line: ScriptLine) => {
    if (!playerShow || !playerEpisode) return;
    setPersisted((prev) => {
      const existing = prev.savedQuotes.find((q) => q.text === line.text);
      if (existing) {
        showToast('Removed quote from Library');
        return {
          ...prev,
          savedQuotes: prev.savedQuotes.filter((q) => q.id !== existing.id),
        };
      }
      showToast('Saved quote to Library');
      return {
        ...prev,
        savedQuotes: [
          {
            id: `q-${Date.now()}`,
            showId: playerShow.id,
            showTitle: playerShow.title,
            episodeTitle: playerEpisode.title,
            speaker: line.speaker,
            text: line.text,
            savedAt: new Date().toISOString(),
          },
          ...prev.savedQuotes,
        ],
      };
    });
  };

  const handleToggleDownload = () => {
    if (!playerEpisode) return;
    setPersisted((prev) => {
      const has = prev.downloadedEpisodeIds.includes(playerEpisode.id);
      showToast(has ? 'Removed offline copy' : 'Saved episode offline');
      return {
        ...prev,
        downloadedEpisodeIds: has
          ? prev.downloadedEpisodeIds.filter((id) => id !== playerEpisode.id)
          : [...prev.downloadedEpisodeIds, playerEpisode.id],
      };
    });
  };

  const handleUnlockChoice = (choice: TwistChoice) => {
    const alreadyUnlocked =
      choice.costCoins === 0 || persisted.unlockedEndings.includes(choice.id);

    if (!alreadyUnlocked) {
      if (persisted.coins < choice.costCoins) {
        showToast(`Need ${choice.costCoins} coins to unlock this ending. Claim your daily streak in Library.`);
        return;
      }
      setPersisted((prev) => ({
        ...prev,
        coins: prev.coins - choice.costCoins,
        unlockedEndings: [...prev.unlockedEndings, choice.id],
      }));
      showToast(`Unlocked: ${choice.endingTitle}`);
    }

    setActiveEndingId(choice.id);
    if (playerEpisode) {
      setActiveLineIndex(playerEpisode.lines.length);
      setIsPlaying(true);
    }
  };

  const handleClaimStreak = () => {
    if (streakClaimedToday) return;
    setPersisted((prev) => ({
      ...prev,
      coins: prev.coins + 20,
      streakDays: prev.streakDays + 1,
      lastClaimDate: todayKey,
    }));
    showToast('Claimed +20 daily streak coins');
  };

  const handlePublishEpisode = (
    showId: string,
    episode: Episode,
    customShowTitle?: string,
    language: Language = 'en',
    genre = 'Thriller'
  ) => {
    if (showId === 'new') {
      const newShow: Show = {
        id: `custom-${Date.now()}`,
        title: customShowTitle || 'Untitled Series',
        subtitle: `Creator Original · ${genre}`,
        language,
        genre,
        rating: '5.0',
        episodesCount: 1,
        listensLabel: 'New release',
        synopsis: episode.hookLine,
        posterTheme: {
          from: '#27173f',
          via: '#161326',
          to: '#09090d',
          accent: '#a78bfa',
          motif: 'contract',
        },
        character: {
          name: episode.lines[1]?.speaker || 'Lead Character',
          role: `Protagonist of ${customShowTitle || 'this original series'}`,
          greeting: `Ask me about "${episode.title}".`,
        },
        episodes: [episode],
      };
      setPersisted((prev) => ({
        ...prev,
        customShows: [newShow, ...prev.customShows],
      }));
      showToast(`Published new series "${newShow.title}"`);
    } else {
      setPersisted((prev) => ({
        ...prev,
        customEpisodesByShow: {
          ...prev.customEpisodesByShow,
          [showId]: [...(prev.customEpisodesByShow[showId] ?? []), episode],
        },
      }));
      showToast(`Published "${episode.title}"`);
    }
  };

  const handleVote = (pollId: string, optionId: string) => {
    if (persisted.votedPolls[pollId]) return;
    setPolls((prev) =>
      prev.map((poll) =>
        poll.id !== pollId
          ? poll
          : {
              ...poll,
              options: poll.options.map((opt) =>
                opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt
              ),
            }
      )
    );
    setPersisted((prev) => ({
      ...prev,
      votedPolls: { ...prev.votedPolls, [pollId]: optionId },
    }));
  };

  const handleAddComment = (showId: string, text: string) => {
    const show = allShows.find((s) => s.id === showId);
    if (!show) return;
    const nextComment: EpisodeComment = {
      id: `c-${Date.now()}`,
      showId,
      showTitle: show.title,
      author: 'You',
      text,
      createdAt: 'Just now',
      likes: 0,
    };
    setPersisted((prev) => ({
      ...prev,
      comments: [nextComment, ...prev.comments],
    }));
  };

  const handleLikeComment = (commentId: string) => {
    setPersisted((prev) => ({
      ...prev,
      comments: prev.comments.map((c) =>
        c.id === commentId ? { ...c, likes: c.likes + 1 } : c
      ),
    }));
  };

  const navItems: { id: ActiveTab; label: string; Icon: typeof Compass }[] = [
    { id: 'discover', label: 'Discover', Icon: Compass },
    { id: 'library', label: 'Library', Icon: Library },
    { id: 'studio', label: 'Studio', Icon: Mic2 },
    { id: 'community', label: 'Community', Icon: MessageSquare },
  ];

  return (
    <div className="min-h-screen bg-[#09090d] text-zinc-100 pb-36 md:pb-24">
      {/* Top Bar Contract: 3 zones — Wordmark | 4 Nav Links | 1 Primary CTA */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#09090d]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 md:h-16 md:px-8">
          <button
            onClick={() => setActiveTab('discover')}
            className="shrink-0 whitespace-nowrap text-lg font-semibold tracking-tight text-white"
          >
            KathaFM
          </button>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
            {navItems.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`shrink-0 whitespace-nowrap text-sm font-medium transition-colors ${
                  activeTab === id
                    ? 'text-white underline decoration-violet-400 decoration-2 underline-offset-8'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <button
            onClick={handleResumeTop}
            className="shrink-0 whitespace-nowrap rounded-lg bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-400 sm:text-sm"
          >
            Listen Now
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main>
        {activeTab === 'discover' && (
          <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 md:px-8">
            {/* Hero Spotlight */}
            {featuredShow && (
              <section className="grid items-stretch gap-8 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#14111f] via-[#0e0e14] to-[#09090d] p-6 lg:grid-cols-[1fr_300px] lg:p-10">
                <div className="flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="text-xs font-medium text-zinc-400">
                      Featured Series · {featuredShow.language === 'te' ? 'Telugu' : 'English'} · {featuredShow.genre}
                    </div>
                    <h1
                      className="max-w-2xl text-3xl font-semibold tracking-tight text-white md:text-5xl md:leading-[1.12]"
                      style={{ textWrap: 'balance' }}
                    >
                      {featuredShow.title}
                    </h1>
                    <p className="max-w-xl text-base leading-relaxed text-zinc-300">
                      {featuredShow.synopsis}
                    </p>
                    <div className="text-xs text-zinc-400">
                      <span>{featuredShow.listensLabel}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{featuredShow.rating} rating</span>
                      <span aria-hidden="true"> · </span>
                      <span>{featuredShow.episodes.length} playable episodes</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={() =>
                        openAndPlay(featuredShow.id, featuredShow.episodes[0].id, 0, true)
                      }
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-violet-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-violet-400"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Play Episode 1</span>
                    </button>
                    <button
                      onClick={() =>
                        setReelsTarget({
                          show: featuredShow,
                          episode: featuredShow.episodes[0],
                        })
                      }
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <Film className="h-4 w-4" />
                      <span>Preview 9:16 Reel</span>
                    </button>
                  </div>
                </div>

                <div className="mx-auto aspect-[3/4] w-full max-w-[280px] overflow-hidden rounded-2xl border border-white/10 lg:h-full lg:max-w-none">
                  <CoverArt show={featuredShow} className="h-full w-full" />
                </div>
              </section>
            )}

            {/* Search & Filters */}
            <section className="space-y-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-xl bg-white/[0.04] p-1">
                    {(
                      [
                        { id: 'all', label: 'All Languages' },
                        { id: 'en', label: 'English' },
                        { id: 'te', label: 'Telugu' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setLangFilter(opt.id)}
                        className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                          langFilter === opt.id
                            ? 'bg-white/15 text-white'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {genres.map((g) => (
                      <button
                        key={g}
                        onClick={() => setGenreFilter(g)}
                        className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                          genreFilter === g
                            ? 'bg-violet-500/20 text-violet-200'
                            : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative w-full md:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search series..."
                    className="min-h-[40px] w-full rounded-xl border border-white/10 bg-white/[0.04] pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Catalog Grid */}
              {filteredShows.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-12 text-center text-sm text-zinc-400">
                  No series match those filters. Try resetting language or search.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                  {filteredShows.map((show) => {
                    const isFollowing = persisted.followingIds.includes(show.id);
                    return (
                      <article key={show.id} className="group flex flex-col">
                        <button
                          onClick={() =>
                            openAndPlay(show.id, show.episodes[0].id, 0, true)
                          }
                          className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-white/10 text-left"
                        >
                          <CoverArt show={show} className="h-full w-full" />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-80 transition-opacity group-hover:opacity-100" />
                          <span className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-violet-500/90 text-white shadow-lg transition-transform group-hover:scale-105">
                            <Play className="ml-0.5 h-4 w-4 fill-current" />
                          </span>
                        </button>

                        <div className="mt-3.5 flex flex-1 flex-col justify-between gap-2">
                          <div>
                            <div className="text-xs text-zinc-400">
                              <span>{show.language === 'te' ? 'Telugu' : 'English'}</span>
                              <span aria-hidden="true"> · </span>
                              <span>{show.genre}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono tabular-nums">{show.rating}</span>
                            </div>
                            <h2 className="mt-1 line-clamp-2 text-[15px] font-semibold leading-snug text-white">
                              {show.title}
                            </h2>
                            <p className="mt-0.5 truncate text-xs text-zinc-400">
                              {show.subtitle}
                            </p>
                          </div>

                          <div className="mt-2 flex items-center gap-2 border-t border-white/10 pt-2.5">
                            <button
                              onClick={() => handleToggleFollow(show.id)}
                              className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                                isFollowing
                                  ? 'text-violet-300'
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              <Bookmark
                                className={`h-3.5 w-3.5 ${isFollowing ? 'fill-current' : ''}`}
                              />
                              <span>{isFollowing ? 'Following' : 'Follow'}</span>
                            </button>
                            <span aria-hidden="true" className="text-zinc-600">
                              ·
                            </span>
                            <button
                              onClick={() =>
                                setReelsTarget({ show, episode: show.episodes[0] })
                              }
                              className="text-xs font-medium text-zinc-400 transition-colors hover:text-white"
                            >
                              9:16 Reel
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'library' && (
          <LibraryView
            shows={allShows}
            history={persisted.history}
            downloadedEpisodeIds={persisted.downloadedEpisodeIds}
            followingIds={persisted.followingIds}
            savedQuotes={persisted.savedQuotes}
            coins={persisted.coins}
            streakDays={persisted.streakDays}
            streakClaimedToday={streakClaimedToday}
            unlockedEndingsCount={persisted.unlockedEndings.length}
            onClaimStreak={handleClaimStreak}
            onPlayShowEpisode={(showId, epId, idx = 0) =>
              openAndPlay(showId, epId, idx, true)
            }
            onRemoveQuote={(id) =>
              setPersisted((prev) => ({
                ...prev,
                savedQuotes: prev.savedQuotes.filter((q) => q.id !== id),
              }))
            }
            onRemoveDownload={(epId) =>
              setPersisted((prev) => ({
                ...prev,
                downloadedEpisodeIds: prev.downloadedEpisodeIds.filter((id) => id !== epId),
              }))
            }
            onToggleFollow={handleToggleFollow}
          />
        )}

        {activeTab === 'studio' && (
          <CreatorStudio shows={allShows} onPublishEpisode={handlePublishEpisode} />
        )}

        {activeTab === 'community' && (
          <CommunityView
            shows={allShows}
            polls={polls}
            votedPolls={persisted.votedPolls}
            comments={persisted.comments}
            onVote={handleVote}
            onAddComment={handleAddComment}
            onLikeComment={handleLikeComment}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-4 border-t border-white/10 bg-[#09090d]/95 backdrop-blur-md md:hidden"
        aria-label="Mobile navigation"
      >
        {navItems.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                active ? 'text-violet-400' : 'text-zinc-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Audio Player Drawer */}
      {playerShow && playerEpisode && (
        <AudioPlayerDrawer
          show={playerShow}
          episode={playerEpisode}
          activeLineIndex={activeLineIndex}
          isPlaying={isPlaying}
          isExpanded={isPlayerExpanded}
          mixer={mixer}
          isDownloaded={persisted.downloadedEpisodeIds.includes(playerEpisode.id)}
          coins={persisted.coins}
          unlockedEndings={persisted.unlockedEndings}
          activeEndingId={activeEndingId}
          savedQuoteTexts={savedQuoteTexts}
          onToggleExpand={() => setIsPlayerExpanded((e) => !e)}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSelectLine={(idx) => {
            setActiveLineIndex(idx);
            setIsPlaying(true);
          }}
          onPrevLine={() => setActiveLineIndex((i) => Math.max(0, i - 1))}
          onNextLine={() =>
            setActiveLineIndex((i) => Math.min(displayedLines.length - 1, i + 1))
          }
          onChangeMixer={setMixer}
          onSaveQuote={handleSaveQuote}
          onToggleDownload={handleToggleDownload}
          onOpenReels={() =>
            setReelsTarget({ show: playerShow, episode: playerEpisode })
          }
          onUnlockChoice={handleUnlockChoice}
          onClose={() => {
            setIsPlaying(false);
            audioEngine.stopSpeech();
            audioEngine.stopBgm();
            setPlayerShowId(null);
            setPlayerEpisodeId(null);
          }}
        />
      )}

      {/* 9:16 Reels Cliffhanger Modal */}
      {reelsTarget && (
        <ReelsPreviewModal
          show={reelsTarget.show}
          episode={reelsTarget.episode}
          onClose={() => setReelsTarget(null)}
          onPlayEpisode={() =>
            openAndPlay(reelsTarget.show.id, reelsTarget.episode.id, 0, true)
          }
        />
      )}

      {/* Lightweight Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-xl border border-white/15 bg-[#15151f] px-4 py-2.5 text-xs font-medium text-zinc-100 shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
