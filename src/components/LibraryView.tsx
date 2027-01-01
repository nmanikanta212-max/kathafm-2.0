import { useState } from 'react';
import { Play, Trash2 } from 'lucide-react';
import { HistoryItem, SavedQuote, Show } from '../types/katha';
import { CoverArt } from './CoverArt';

interface LibraryViewProps {
  shows: Show[];
  history: HistoryItem[];
  downloadedEpisodeIds: string[];
  followingIds: string[];
  savedQuotes: SavedQuote[];
  coins: number;
  streakDays: number;
  streakClaimedToday: boolean;
  unlockedEndingsCount: number;
  onClaimStreak: () => void;
  onPlayShowEpisode: (showId: string, episodeId: string, lineIndex?: number) => void;
  onRemoveQuote: (quoteId: string) => void;
  onRemoveDownload: (episodeId: string) => void;
  onToggleFollow: (showId: string) => void;
}

type LibTab = 'history' | 'downloads' | 'following' | 'quotes';

export function LibraryView({
  shows,
  history,
  downloadedEpisodeIds,
  followingIds,
  savedQuotes,
  coins,
  streakDays,
  streakClaimedToday,
  unlockedEndingsCount,
  onClaimStreak,
  onPlayShowEpisode,
  onRemoveQuote,
  onRemoveDownload,
  onToggleFollow,
}: LibraryViewProps) {
  const [tab, setTab] = useState<LibTab>('history');

  const tabs: { id: LibTab; label: string; count: number }[] = [
    { id: 'history', label: 'History', count: history.length },
    { id: 'downloads', label: 'Downloads', count: downloadedEpisodeIds.length },
    { id: 'following', label: 'Following', count: followingIds.length },
    { id: 'quotes', label: 'Saved Quotes', count: savedQuotes.length },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 md:px-8">
      {/* Header + Streak / Coins Summary */}
      <div className="flex flex-col gap-6 border-b border-white/10 pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
            Library & Rewards
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Pick up where you left off, manage offline copies, and collect daily coins for interactive endings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-xs text-zinc-400">Coins Balance</div>
            <div className="font-mono text-2xl font-semibold tabular-nums text-amber-300">
              {coins}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Listening Streak</div>
            <div className="font-mono text-2xl font-semibold tabular-nums text-white">
              {streakDays}d
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-400">Unlocked Endings</div>
            <div className="font-mono text-2xl font-semibold tabular-nums text-white">
              {unlockedEndingsCount}
            </div>
          </div>
          <button
            onClick={onClaimStreak}
            disabled={streakClaimedToday}
            className="min-h-[44px] rounded-xl bg-violet-500 px-4 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:bg-white/10 disabled:text-zinc-400"
          >
            {streakClaimedToday ? 'Daily Claimed' : 'Claim +20 Coins'}
          </button>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-white/[0.04] p-1 w-fit">
        {tabs.map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
              tab === item.id
                ? 'bg-white/12 text-white'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {item.label}{' '}
            <span className="ml-1 font-mono text-[11px] tabular-nums text-zinc-500">
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'history' && (
        <div className="divide-y divide-white/10">
          {history.length === 0 ? (
            <p className="py-12 text-sm text-zinc-400">
              No listening history yet. Play any series from Discover to save your place automatically.
            </p>
          ) : (
            history.map((item) => {
              const show = shows.find((s) => s.id === item.showId);
              const ep = show?.episodes.find((e) => e.id === item.episodeId);
              if (!show || !ep) return null;
              return (
                <div
                  key={`${item.showId}-${item.episodeId}`}
                  className="flex items-center justify-between gap-4 py-4"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg">
                      <CoverArt show={show} className="h-full w-full" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-white">{show.title}</div>
                      <div className="truncate text-xs text-zinc-400">
                        Ep {ep.number} · {ep.title} · Line {item.lineIndex + 1} of {ep.lines.length}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => onPlayShowEpisode(show.id, ep.id, item.lineIndex)}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-lg bg-white/10 px-3.5 text-xs font-medium text-white transition-colors hover:bg-violet-500"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Resume</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'downloads' && (
        <div className="divide-y divide-white/10">
          {downloadedEpisodeIds.length === 0 ? (
            <p className="py-12 text-sm text-zinc-400">
              Save any episode from the player header to keep an offline script copy here.
            </p>
          ) : (
            downloadedEpisodeIds.map((epId) => {
              const show = shows.find((s) => s.episodes.some((e) => e.id === epId));
              const ep = show?.episodes.find((e) => e.id === epId);
              if (!show || !ep) return null;
              return (
                <div key={epId} className="flex items-center justify-between gap-4 py-4">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="h-14 w-11 shrink-0 overflow-hidden rounded-lg">
                      <CoverArt show={show} className="h-full w-full" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-white">{ep.title}</div>
                      <div className="truncate text-xs text-zinc-400">
                        {show.title} · <span className="font-mono tabular-nums">{ep.durationLabel}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      onClick={() => onPlayShowEpisode(show.id, ep.id, 0)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-medium text-white hover:bg-violet-500"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Play</span>
                    </button>
                    <button
                      onClick={() => onRemoveDownload(epId)}
                      aria-label="Remove offline copy"
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'following' && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {followingIds.length === 0 ? (
            <p className="col-span-full py-12 text-sm text-zinc-400">
              Follow your favorite series on Discover to track new episodes here.
            </p>
          ) : (
            followingIds.map((showId) => {
              const show = shows.find((s) => s.id === showId);
              if (!show) return null;
              return (
                <div
                  key={show.id}
                  className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                >
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl">
                    <CoverArt show={show} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-white">{show.title}</div>
                    <div className="mt-0.5 text-xs text-zinc-400">
                      {show.language === 'te' ? 'Telugu' : 'English'} · {show.genre}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => onPlayShowEpisode(show.id, show.episodes[0].id, 0)}
                        className="rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-400"
                      >
                        Play
                      </button>
                      <button
                        onClick={() => onToggleFollow(show.id)}
                        className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10"
                      >
                        Unfollow
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'quotes' && (
        <div className="space-y-3">
          {savedQuotes.length === 0 ? (
            <p className="py-12 text-sm text-zinc-400">
              Tap the bookmark icon on any line in the live script reader to save quotes here.
            </p>
          ) : (
            savedQuotes.map((quote) => (
              <div
                key={quote.id}
                className="flex items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5"
              >
                <div className="space-y-2">
                  <div className="text-xs text-zinc-400">
                    {quote.showTitle} · {quote.episodeTitle} · {quote.speaker}
                  </div>
                  <p className="text-[15px] leading-relaxed text-white">“{quote.text}”</p>
                </div>
                <button
                  onClick={() => onRemoveQuote(quote.id)}
                  aria-label="Delete saved quote"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/10 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
