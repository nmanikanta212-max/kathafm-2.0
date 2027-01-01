import { useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  Pause,
  Play,
  Send,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
  X,
} from 'lucide-react';
import {
  Episode,
  MixerLevels,
  ScriptLine,
  SfxKey,
  Show,
  TwistChoice,
} from '../types/katha';
import { audioEngine } from '../lib/audioEngine';
import { CoverArt } from './CoverArt';

interface AudioPlayerDrawerProps {
  show: Show;
  episode: Episode;
  activeLineIndex: number;
  isPlaying: boolean;
  isExpanded: boolean;
  mixer: MixerLevels;
  isDownloaded: boolean;
  coins: number;
  unlockedEndings: string[];
  activeEndingId: string | null;
  savedQuoteTexts: Set<string>;
  onToggleExpand: () => void;
  onTogglePlay: () => void;
  onSelectLine: (idx: number) => void;
  onPrevLine: () => void;
  onNextLine: () => void;
  onChangeMixer: (next: MixerLevels) => void;
  onSaveQuote: (line: ScriptLine) => void;
  onToggleDownload: () => void;
  onOpenReels: () => void;
  onUnlockChoice: (choice: TwistChoice) => void;
  onClose: () => void;
}

type PlayerTab = 'script' | 'mixer' | 'recap' | 'chat';

const SFX_PADS: { key: SfxKey; label: string }[] = [
  { key: 'door', label: 'Door Creak' },
  { key: 'thunder', label: 'Thunder' },
  { key: 'heartbeat', label: 'Heartbeat' },
  { key: 'chime', label: 'Reveal Chime' },
  { key: 'levelup', label: 'Level Up' },
  { key: 'rain', label: 'Rain Hit' },
];

export function AudioPlayerDrawer({
  show,
  episode,
  activeLineIndex,
  isPlaying,
  isExpanded,
  mixer,
  isDownloaded,
  coins,
  unlockedEndings,
  activeEndingId,
  savedQuoteTexts,
  onToggleExpand,
  onTogglePlay,
  onSelectLine,
  onPrevLine,
  onNextLine,
  onChangeMixer,
  onSaveQuote,
  onToggleDownload,
  onOpenReels,
  onUnlockChoice,
  onClose,
}: AudioPlayerDrawerProps) {
  const [tab, setTab] = useState<PlayerTab>('script');

  // AI Recap state
  const [recapText, setRecapText] = useState('');
  const [recapLoading, setRecapLoading] = useState(false);
  const [recapError, setRecapError] = useState('');

  // Characterbot state
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'model'; text: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState('');

  // Reset AI panels when episode switches
  useEffect(() => {
    setRecapText('');
    setRecapError('');
    setChatHistory([{ role: 'model', text: show.character.greeting }]);
    setChatError('');
  }, [show.id, show.character.greeting, episode.id]);

  const activeChoice = episode.choices?.find((c) => c.id === activeEndingId);
  const displayedLines: ScriptLine[] = activeChoice
    ? [...episode.lines, ...activeChoice.endingLines]
    : episode.lines;

  const currentLine = displayedLines[activeLineIndex] ?? displayedLines[0];

  const handleGenerateRecap = async () => {
    setRecapLoading(true);
    setRecapError('');
    try {
      const res = await fetch('/api/recap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          showTitle: show.title,
          episodeNumber: episode.number,
          episodeTitle: episode.title,
          language: show.language,
          scriptLines: displayedLines,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRecapError(data.error || 'Could not generate recap.');
      } else {
        setRecapText(data.recap || '');
      }
    } catch {
      setRecapError('Unable to reach the recap service. Please try again.');
    } finally {
      setRecapLoading(false);
    }
  };

  const handleSendChat = async () => {
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;
    const nextHistory = [...chatHistory, { role: 'user' as const, text: trimmed }];
    setChatHistory(nextHistory);
    setChatInput('');
    setChatLoading(true);
    setChatError('');

    try {
      const res = await fetch('/api/character-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          showTitle: show.title,
          characterName: show.character.name,
          characterRole: show.character.role,
          language: show.language,
          episodeContext: `${episode.title}: ${displayedLines.map((l) => l.text).join(' ')}`,
          history: nextHistory,
          message: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChatError(data.error || 'Characterbot could not reply.');
      } else {
        setChatHistory((prev) => [...prev, { role: 'model', text: data.reply || '' }]);
      }
    } catch {
      setChatError('Unable to reach Characterbot. Please try again.');
    } finally {
      setChatLoading(false);
    }
  };

  const progressPct =
    displayedLines.length > 1
      ? Math.round((activeLineIndex / (displayedLines.length - 1)) * 100)
      : 100;

  return (
    <>
      {/* Full Expanded Player Modal/Sheet */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#09090d]/95 backdrop-blur-xl"
          role="dialog"
          aria-modal="true"
          aria-label={`Playing ${show.title}`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 md:px-8">
            <button
              onClick={onToggleExpand}
              className="flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-sm text-zinc-300 transition-colors hover:text-white"
            >
              <ChevronDown className="h-5 w-5" />
              <span className="whitespace-nowrap">Minimize</span>
            </button>

            <div className="min-w-0 px-3 text-center">
              <div className="truncate text-sm font-semibold text-white">{show.title}</div>
              <div className="truncate text-xs text-zinc-400">
                Ep {episode.number} · {episode.title}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={onOpenReels}
                aria-label="Preview 9:16 Reels Cliffhanger"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Film className="h-4 w-4" />
              </button>
              <button
                onClick={onToggleDownload}
                aria-label={isDownloaded ? 'Remove offline copy' : 'Save offline'}
                className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors hover:bg-white/10 ${
                  isDownloaded ? 'text-violet-400' : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Download className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body: Desktop 2-col split, Mobile stacked */}
          <div className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-6 overflow-y-auto px-4 py-6 lg:grid-cols-[340px_1fr] lg:px-8">
            {/* Left Poster + Transport */}
            <div className="flex flex-col justify-between gap-6">
              <div>
                <div className="mx-auto aspect-[3/4] max-w-[260px] overflow-hidden rounded-2xl border border-white/10 shadow-2xl lg:max-w-none">
                  <CoverArt show={show} className="h-full w-full" />
                </div>
                <div className="mt-4">
                  <div className="text-xs text-zinc-400">
                    {show.language === 'te' ? 'Telugu' : 'English'} · {show.genre} ·{' '}
                    <span className="font-mono tabular-nums">{episode.durationLabel}</span>
                  </div>
                  <h2 className="mt-1 text-xl font-semibold text-white">{episode.title}</h2>
                  <p className="mt-1 text-sm text-zinc-400">
                    Now speaking: <span className="text-zinc-200">{currentLine?.speaker}</span> (
                    {currentLine?.voiceProfile})
                  </p>
                </div>
              </div>

              {/* Transport */}
              <div className="space-y-4 border-t border-white/10 pt-4">
                <div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-violet-500 transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between font-mono text-[11px] tabular-nums text-zinc-400">
                    <span>Line {activeLineIndex + 1}</span>
                    <span>{displayedLines.length} lines</span>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-4">
                  <button
                    onClick={onPrevLine}
                    aria-label="Previous line"
                    className="flex h-11 w-11 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <SkipBack className="h-5 w-5" />
                  </button>
                  <button
                    onClick={onTogglePlay}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-500 text-white shadow-lg shadow-violet-950/50 transition-transform hover:bg-violet-400 active:scale-95"
                  >
                    {isPlaying ? (
                      <Pause className="h-6 w-6 fill-current" />
                    ) : (
                      <Play className="ml-0.5 h-6 w-6 fill-current" />
                    )}
                  </button>
                  <button
                    onClick={onNextLine}
                    aria-label="Next line"
                    className="flex h-11 w-11 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <SkipForward className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex items-center justify-center gap-2">
                  {[0.85, 1, 1.15, 1.3].map((rate) => (
                    <button
                      key={rate}
                      onClick={() => onChangeMixer({ ...mixer, playbackRate: rate })}
                      className={`rounded-md px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                        mixer.playbackRate === rate
                          ? 'bg-white/15 text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {rate}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Interactive Tabs */}
            <div className="flex min-h-[380px] flex-col rounded-2xl border border-white/10 bg-white/[0.03]">
              <div className="flex items-center gap-1 border-b border-white/10 p-2">
                {(
                  [
                    { id: 'script', label: 'Script' },
                    { id: 'mixer', label: 'Audio Mixer' },
                    { id: 'recap', label: 'AI Recap' },
                    { id: 'chat', label: 'Characterbot' },
                  ] as { id: PlayerTab; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:text-sm ${
                      tab === item.id
                        ? 'bg-violet-500/20 text-violet-200'
                        : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                {tab === 'script' && (
                  <div className="space-y-3">
                    {displayedLines.map((line, idx) => {
                      const isActive = idx === activeLineIndex;
                      const isSaved = savedQuoteTexts.has(line.text);
                      return (
                        <div
                          key={line.id}
                          onClick={() => onSelectLine(idx)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') onSelectLine(idx);
                          }}
                          className={`group flex cursor-pointer items-start justify-between gap-4 rounded-xl border p-4 transition-colors ${
                            isActive
                              ? 'border-violet-400/50 bg-violet-500/10'
                              : 'border-white/5 bg-transparent hover:border-white/15 hover:bg-white/[0.03]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-xs text-zinc-400">
                              <span className={isActive ? 'font-semibold text-violet-300' : 'text-zinc-300'}>
                                {line.speaker}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{line.voiceProfile}</span>
                              {line.sfx && line.sfx !== 'none' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-zinc-500">SFX: {line.sfx}</span>
                                </>
                              )}
                            </div>
                            <p
                              className={`mt-1.5 text-[15px] leading-relaxed ${
                                isActive ? 'text-white' : 'text-zinc-300'
                              }`}
                            >
                              {line.text}
                            </p>
                          </div>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSaveQuote(line);
                            }}
                            aria-label="Save quote to Library"
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                              isSaved
                                ? 'bg-violet-500/20 text-violet-300'
                                : 'text-zinc-500 hover:bg-white/10 hover:text-zinc-200'
                            }`}
                          >
                            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                          </button>
                        </div>
                      );
                    })}

                    {/* Interactive Twist Endings */}
                    {episode.choices && episode.choices.length > 0 && (
                      <div className="mt-6 border-t border-white/10 pt-5">
                        <div className="text-sm font-semibold text-white">
                          Choose Your Twist Ending
                        </div>
                        <p className="mt-1 text-xs text-zinc-400">
                          Your balance: <span className="font-mono tabular-nums text-amber-300">{coins} coins</span>
                        </p>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          {episode.choices.map((choice) => {
                            const unlocked =
                              choice.costCoins === 0 || unlockedEndings.includes(choice.id);
                            const selected = activeEndingId === choice.id;
                            return (
                              <button
                                key={choice.id}
                                onClick={() => onUnlockChoice(choice)}
                                className={`rounded-xl border p-4 text-left transition-colors ${
                                  selected
                                    ? 'border-violet-400 bg-violet-500/15'
                                    : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-medium text-white">
                                    {choice.label}
                                  </span>
                                  <span className="font-mono text-xs tabular-nums text-amber-300">
                                    {unlocked ? 'Unlocked' : `${choice.costCoins} coins`}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                                  {choice.endingSummary}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'mixer' && (
                  <div className="space-y-8">
                    <div className="space-y-5">
                      <div className="flex items-center gap-2 text-sm font-semibold text-white">
                        <Sliders className="h-4 w-4 text-violet-400" />
                        <span>3-Layer Audio Mixer</span>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-zinc-300">Voice Narration (Foreground)</span>
                          <span className="font-mono tabular-nums text-zinc-400">
                            {Math.round(mixer.voiceVolume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={mixer.voiceVolume}
                          onChange={(e) =>
                            onChangeMixer({ ...mixer, voiceVolume: Number(e.target.value) })
                          }
                          className="mixer-slider w-full"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-zinc-300">Mood BGM Bed (Background · {episode.mood})</span>
                          <span className="font-mono tabular-nums text-zinc-400">
                            {Math.round(mixer.bgmVolume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={mixer.bgmVolume}
                          onChange={(e) =>
                            onChangeMixer({ ...mixer, bgmVolume: Number(e.target.value) })
                          }
                          className="mixer-slider w-full"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-zinc-300">Foley / SFX Hits (Mid-ground)</span>
                          <span className="font-mono tabular-nums text-zinc-400">
                            {Math.round(mixer.sfxVolume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={mixer.sfxVolume}
                          onChange={(e) =>
                            onChangeMixer({ ...mixer, sfxVolume: Number(e.target.value) })
                          }
                          className="mixer-slider w-full"
                        />
                      </div>
                    </div>

                    <div className="border-t border-white/10 pt-6">
                      <div className="text-sm font-semibold text-white">Live SFX Triggers</div>
                      <p className="mt-1 text-xs text-zinc-400">
                        Test synthesized foley cues directly through your browser audio engine.
                      </p>
                      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        {SFX_PADS.map((pad) => (
                          <button
                            key={pad.key}
                            onClick={() => audioEngine.playSfx(pad.key, mixer.sfxVolume)}
                            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-violet-400/50 hover:bg-violet-500/15 hover:text-white active:scale-[0.98]"
                          >
                            <Volume2 className="h-3.5 w-3.5 text-violet-300" />
                            <span>{pad.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'recap' && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-base font-semibold text-white">Spoiler-Safe AI Recap</h3>
                      <p className="mt-1 text-sm text-zinc-400">
                        Generate a tight catch-up strictly through Episode {episode.number} with no future spoilers.
                      </p>
                    </div>

                    <button
                      onClick={handleGenerateRecap}
                      disabled={recapLoading}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-violet-500 px-5 text-sm font-medium text-white transition-colors hover:bg-violet-400 disabled:opacity-50"
                    >
                      {recapLoading ? 'Summarizing episode...' : 'Generate Catch-Up Recap'}
                    </button>

                    {recapError && (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
                        {recapError}
                      </div>
                    )}

                    {recapText && (
                      <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5 text-[15px] leading-relaxed text-zinc-100 whitespace-pre-wrap">
                        {recapText}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'chat' && (
                  <div className="flex h-full min-h-[320px] flex-col gap-4">
                    <div>
                      <div className="text-sm font-semibold text-white">{show.character.name}</div>
                      <div className="text-xs text-zinc-400">{show.character.role}</div>
                    </div>

                    <div className="flex-1 space-y-3 overflow-y-auto pr-1">
                      {chatHistory.map((msg, i) => (
                        <div
                          key={i}
                          className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                              msg.role === 'user'
                                ? 'bg-violet-500 text-white'
                                : 'border border-white/10 bg-white/[0.05] text-zinc-100'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      ))}
                      {chatLoading && (
                        <div className="text-xs text-zinc-400">
                          {show.character.name} is replying...
                        </div>
                      )}
                      {chatError && (
                        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                          {chatError}
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleSendChat();
                        }}
                        placeholder={`Ask ${show.character.name} a question...`}
                        className="min-h-[44px] flex-1 rounded-xl border border-white/15 bg-black/40 px-4 text-sm text-white placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
                      />
                      <button
                        onClick={() => void handleSendChat()}
                        disabled={chatLoading || !chatInput.trim()}
                        aria-label="Send message"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500 text-white transition-colors hover:bg-violet-400 disabled:opacity-40"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Docked Mini Player Bar */}
      {!isExpanded && (
        <div className="fixed bottom-16 left-0 right-0 z-40 border-t border-white/10 bg-[#101017]/95 backdrop-blur-md md:bottom-0">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 md:px-6">
            <button
              onClick={onToggleExpand}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-white/10">
                <CoverArt show={show} className="h-full w-full" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-white">{show.title}</div>
                <div className="truncate text-xs text-zinc-400">
                  Ep {episode.number} · {currentLine?.speaker}: {currentLine?.text}
                </div>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-500 text-white transition-colors hover:bg-violet-400"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-4 w-4 fill-current" />
                )}
              </button>
              <button
                onClick={onToggleExpand}
                aria-label="Expand player"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <button
                onClick={onClose}
                aria-label="Close player"
                className="hidden h-10 w-10 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/10 hover:text-white sm:flex"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
