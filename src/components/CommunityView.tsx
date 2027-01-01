import { useState } from 'react';
import { ThumbsUp } from 'lucide-react';
import { CommunityPoll, EpisodeComment, Show } from '../types/katha';

interface CommunityViewProps {
  shows: Show[];
  polls: CommunityPoll[];
  votedPolls: Record<string, string>;
  comments: EpisodeComment[];
  onVote: (pollId: string, optionId: string) => void;
  onAddComment: (showId: string, text: string) => void;
  onLikeComment: (commentId: string) => void;
}

export function CommunityView({
  shows,
  polls,
  votedPolls,
  comments,
  onVote,
  onAddComment,
  onLikeComment,
}: CommunityViewProps) {
  const [selectedShowId, setSelectedShowId] = useState(shows[0]?.id ?? 'shadow-heir');
  const [commentText, setCommentText] = useState('');

  const handleSubmit = () => {
    const trimmed = commentText.trim();
    if (!trimmed) return;
    onAddComment(selectedShowId, trimmed);
    setCommentText('');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 md:px-8">
      <div className="border-b border-white/10 pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
          Community
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Vote on upcoming story twists and share spoiler-free listener reactions.
        </p>
      </div>

      {/* Polls */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white">Active Twist Polls</h2>
        <div className="grid gap-5 md:grid-cols-2">
          {polls.map((poll) => {
            const totalVotes = poll.options.reduce((sum, o) => sum + o.votes, 0) || 1;
            const picked = votedPolls[poll.id];
            return (
              <div
                key={poll.id}
                className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5"
              >
                <div>
                  <div className="text-xs text-violet-300">{poll.showTitle}</div>
                  <h3 className="mt-1 text-base font-medium leading-snug text-white">
                    {poll.question}
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {poll.options.map((opt) => {
                    const pct = Math.round((opt.votes / totalVotes) * 100);
                    const isPicked = picked === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => onVote(poll.id, opt.id)}
                        className={`relative w-full overflow-hidden rounded-xl border px-4 py-3 text-left transition-colors ${
                          isPicked
                            ? 'border-violet-400 bg-violet-500/15'
                            : 'border-white/10 bg-black/20 hover:border-white/25'
                        }`}
                      >
                        <div
                          className="pointer-events-none absolute inset-y-0 left-0 bg-violet-500/20 transition-all duration-300"
                          style={{ width: picked ? `${pct}%` : '0%' }}
                        />
                        <div className="relative flex items-center justify-between gap-3 text-sm">
                          <span className="text-zinc-100">{opt.label}</span>
                          {picked && (
                            <span className="font-mono text-xs tabular-nums text-zinc-300">
                              {pct}%
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="font-mono text-xs tabular-nums text-zinc-500">
                  {totalVotes} total votes
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Episode Comments */}
      <section className="space-y-5">
        <h2 className="text-lg font-semibold text-white">Episode Reactions</h2>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedShowId}
              onChange={(e) => setSelectedShowId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-white/15 bg-[#0f0f15] px-3 text-sm text-white sm:w-64"
            >
              {shows.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmit();
              }}
              placeholder="Share a reaction or theory (no spoilers)..."
              className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-[#0f0f15] px-4 text-sm text-white placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
            />
            <button
              onClick={handleSubmit}
              disabled={!commentText.trim()}
              className="min-h-[44px] rounded-xl bg-violet-500 px-5 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:opacity-40"
            >
              Post
            </button>
          </div>
        </div>

        <div className="divide-y divide-white/10">
          {comments.map((comment) => (
            <div key={comment.id} className="flex items-start justify-between gap-4 py-4">
              <div className="space-y-1">
                <div className="text-xs text-zinc-400">
                  <span className="font-medium text-zinc-200">{comment.author}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{comment.showTitle}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{comment.createdAt}</span>
                </div>
                <p className="text-sm leading-relaxed text-zinc-200">{comment.text}</p>
              </div>
              <button
                onClick={() => onLikeComment(comment.id)}
                className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs text-zinc-300 transition-colors hover:border-violet-400/50 hover:text-white"
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                <span className="font-mono tabular-nums">{comment.likes}</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
