import { useState } from 'react';
import { Copy, Check, Play, X } from 'lucide-react';
import { Episode, Show } from '../types/katha';
import { CoverArt } from './CoverArt';

interface ReelsPreviewModalProps {
  show: Show;
  episode: Episode;
  onClose: () => void;
  onPlayEpisode: () => void;
}

export function ReelsPreviewModal({
  show,
  episode,
  onClose,
  onPlayEpisode,
}: ReelsPreviewModalProps) {
  const [copied, setCopied] = useState(false);

  const shareText = `${show.title} — Ep ${episode.number}: "${episode.hookLine}" Listen on KathaFM.`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="9:16 Reels Cliffhanger Preview"
    >
      <div className="relative w-full max-w-[340px] overflow-hidden rounded-3xl border border-white/10 bg-[#09090d] shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close preview"
          className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-zinc-200 transition-colors hover:bg-black/80 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative aspect-[9/16] w-full overflow-hidden">
          <CoverArt show={show} className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/20 to-[#09090d]" />

          <div className="absolute inset-x-0 top-5 px-5 text-left">
            <div className="text-xs font-medium text-zinc-200">
              KathaFM · {show.language === 'te' ? 'Telugu' : 'English'}
            </div>
            <div className="mt-1 text-lg font-semibold leading-snug text-white">
              {show.title}
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-0 space-y-5 p-5">
            <div className="flex h-10 items-end justify-center gap-1" aria-hidden="true">
              {[0.4, 0.75, 1, 0.55, 0.85, 0.45, 0.95, 0.6, 0.8, 0.5, 0.9, 0.4].map((h, i) => (
                <span
                  key={i}
                  className="eq-bar w-1 rounded-full bg-violet-400"
                  style={{
                    height: `${Math.round(h * 34)}px`,
                    animationDelay: `${i * 75}ms`,
                  }}
                />
              ))}
            </div>

            <div className="rounded-xl bg-black/65 p-4 backdrop-blur-md">
              <div className="text-xs text-violet-300">
                Episode {episode.number} · {episode.title}
              </div>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-white">
                “{episode.hookLine}”
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={handleCopy}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-medium text-white transition-colors hover:bg-white/15"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Copied' : 'Copy Hook'}</span>
              </button>
              <button
                onClick={() => {
                  onClose();
                  onPlayEpisode();
                }}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-violet-500 px-3 text-xs font-semibold text-white transition-colors hover:bg-violet-400"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Play Now</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
