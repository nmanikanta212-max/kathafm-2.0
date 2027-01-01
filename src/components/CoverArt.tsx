import { useState } from 'react';
import { Show } from '../types/katha';

interface CoverArtProps {
  show: Show;
  className?: string;
  showTitleOverlay?: boolean;
}

export function CoverArt({ show, className = '', showTitleOverlay = false }: CoverArtProps) {
  const [imgError, setImgError] = useState(false);
  const useImage = Boolean(show.coverUrl) && !imgError;

  return (
    <div
      className={`relative overflow-hidden bg-zinc-950 ${className}`}
      style={{
        backgroundImage: `linear-gradient(155deg, ${show.posterTheme.from} 0%, ${show.posterTheme.via} 52%, ${show.posterTheme.to} 100%)`,
      }}
    >
      {useImage ? (
        <img
          src={show.coverUrl}
          alt={show.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center select-none">
          {show.posterTheme.motif === 'contract' && (
            <svg
              viewBox="0 0 180 220"
              className="h-44 w-36 opacity-80"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="mcLine" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#e9d5ff" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.3" />
                </linearGradient>
              </defs>
              <rect
                x="24"
                y="20"
                width="132"
                height="180"
                rx="6"
                fill="none"
                stroke="url(#mcLine)"
                strokeWidth="1.5"
              />
              <path
                d="M24 68 L90 116 L156 68"
                fill="none"
                stroke="#c084fc"
                strokeOpacity="0.65"
                strokeWidth="1.5"
              />
              <circle
                cx="90"
                cy="116"
                r="14"
                fill="#1d1130"
                stroke="#e9d5ff"
                strokeWidth="1.5"
              />
              <line x1="90" y1="130" x2="90" y2="180" stroke="#c084fc" strokeOpacity="0.35" strokeDasharray="3 5" />
              <circle cx="58" cy="180" r="3" fill="#c084fc" />
              <circle cx="122" cy="180" r="3" fill="#f59e0b" />
            </svg>
          )}
          {show.posterTheme.motif === 'chandrahasa' && (
            <svg
              viewBox="0 0 180 220"
              className="h-44 w-36 opacity-85"
              aria-hidden="true"
            >
              <circle
                cx="90"
                cy="86"
                r="42"
                fill="none"
                stroke="#f59e0b"
                strokeOpacity="0.55"
                strokeWidth="1.25"
              />
              <path
                d="M110 56 A32 32 0 1 0 110 116 A24 24 0 1 1 110 56 Z"
                fill="#fde68a"
                fillOpacity="0.75"
              />
              <line x1="90" y1="118" x2="90" y2="196" stroke="#e2e8f0" strokeWidth="2.5" />
              <line x1="68" y1="142" x2="112" y2="142" stroke="#f59e0b" strokeWidth="2.5" />
              <path
                d="M42 196 H138 M54 182 H126 M66 168 H114"
                stroke="#94a3b8"
                strokeOpacity="0.4"
                strokeWidth="1"
              />
            </svg>
          )}
          {show.posterTheme.motif === 'default' && (
            <div className="space-y-2">
              <div className="text-3xl font-semibold tracking-tight text-white/90">
                {show.title.split(':')[0]}
              </div>
              <div className="text-xs text-zinc-300">{show.genre}</div>
            </div>
          )}
          {show.posterTheme.motif !== 'default' && !showTitleOverlay && (
            <div className="mt-3 max-w-[16ch] text-sm font-semibold leading-snug text-zinc-100">
              {show.title.split(':')[0]}
            </div>
          )}
        </div>
      )}

      {showTitleOverlay && (
        <>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5">
            <div className="text-xs text-zinc-300">
              {show.language === 'te' ? 'Telugu' : 'English'} · {show.genre}
            </div>
            <div className="mt-1 text-lg font-semibold leading-snug text-white">
              {show.title}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
