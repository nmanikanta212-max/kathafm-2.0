import { useState } from 'react';
import { Play, Plus, Trash2, Volume2 } from 'lucide-react';
import { VOICE_PROFILES } from '../data/catalog';
import { audioEngine } from '../lib/audioEngine';
import { Episode, Language, MoodBed, ScriptLine, SfxKey, Show } from '../types/katha';

interface CreatorStudioProps {
  shows: Show[];
  onPublishEpisode: (showId: string, episode: Episode, customShowTitle?: string, language?: Language, genre?: string) => void;
}

const SFX_OPTIONS: SfxKey[] = ['none', 'door', 'thunder', 'heartbeat', 'chime', 'levelup', 'rain'];

export function CreatorStudio({ shows, onPublishEpisode }: CreatorStudioProps) {
  const [targetShowId, setTargetShowId] = useState<string>(shows[0]?.id ?? 'new');
  const [seriesTitle, setSeriesTitle] = useState('Midnight Frequency');
  const [language, setLanguage] = useState<Language>('en');
  const [genre, setGenre] = useState('Thriller');
  const [mood, setMood] = useState<MoodBed>('noir');
  const [premise, setPremise] = useState(
    'A night-shift radio engineer picks up a live broadcast from thirty seconds in the future warning him not to open the studio door.'
  );
  const [cliffhanger, setCliffhanger] = useState('The voice on the radio turns out to be his own.');

  const [episodeTitle, setEpisodeTitle] = useState('Signal From Tomorrow');
  const [hookLine, setHookLine] = useState('Thirty seconds ahead, someone just locked the stairwell.');
  const [lines, setLines] = useState<ScriptLine[]>([
    {
      id: 'draft-1',
      speaker: 'Narrator',
      voiceProfile: 'Deep Baritone',
      sfx: 'rain',
      text: 'Static rolled over Frequency 98.4 as the studio clock clicked toward 2:00 AM.',
    },
    {
      id: 'draft-2',
      speaker: 'Rohan',
      voiceProfile: 'Youthful Hero',
      sfx: 'heartbeat',
      text: 'Who is patched into channel three? I pulled the master uplink ten minutes ago.',
    },
  ]);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [publishedMsg, setPublishedMsg] = useState('');

  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    setPublishedMsg('');
    try {
      const selectedShow = shows.find((s) => s.id === targetShowId);
      const res = await fetch('/api/studio/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedShow ? selectedShow.title : seriesTitle,
          genre: selectedShow ? selectedShow.genre : genre,
          language: selectedShow ? selectedShow.language : language,
          premise,
          cliffhanger,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not generate script.');
      } else {
        setEpisodeTitle(data.episodeTitle || episodeTitle);
        setHookLine(data.hookLine || hookLine);
        if (Array.isArray(data.lines) && data.lines.length > 0) {
          setLines(
            data.lines.map((l: { speaker?: string; voiceProfile?: string; sfx?: string; text?: string }, i: number) => ({
              id: `gen-${Date.now()}-${i}`,
              speaker: l.speaker || 'Narrator',
              voiceProfile: l.voiceProfile || 'Balanced Narrator',
              sfx: SFX_OPTIONS.includes(l.sfx as SfxKey) ? (l.sfx as SfxKey) : 'none',
              text: l.text || '',
            }))
          );
        }
      }
    } catch {
      setError('Unable to reach the script studio service.');
    } finally {
      setGenerating(false);
    }
  };

  const handleAddLine = () => {
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}`,
        speaker: 'Narrator',
        voiceProfile: 'Balanced Narrator',
        sfx: 'none',
        text: '',
      },
    ]);
  };

  const handleUpdateLine = (id: string, patch: Partial<ScriptLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const handleRemoveLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handlePreviewLine = (line: ScriptLine) => {
    const selectedShow = shows.find((s) => s.id === targetShowId);
    const activeLang = selectedShow ? selectedShow.language : language;
    if (line.sfx && line.sfx !== 'none') audioEngine.playSfx(line.sfx, 0.7);
    audioEngine.speakLine(line.text, activeLang, line.voiceProfile, 0.9, 1, () => {});
  };

  const handlePublish = () => {
    const validLines = lines.filter((l) => l.text.trim().length > 0);
    if (!episodeTitle.trim() || validLines.length === 0) {
      setError('Add an episode title and at least one dialogue line before publishing.');
      return;
    }
    const existingShow = shows.find((s) => s.id === targetShowId);
    const nextNum = existingShow ? existingShow.episodes.length + 1 : 1;
    const ep: Episode = {
      id: `user-ep-${Date.now()}`,
      number: nextNum,
      title: episodeTitle.trim(),
      durationLabel: `0${Math.max(1, validLines.length)}:15`,
      mood,
      hookLine: hookLine.trim() || validLines[validLines.length - 1].text,
      lines: validLines,
      isUserDraft: true,
    };

    onPublishEpisode(
      targetShowId,
      ep,
      targetShowId === 'new' ? seriesTitle.trim() || 'Untitled Series' : undefined,
      language,
      genre
    );
    setPublishedMsg(
      targetShowId === 'new'
        ? `Published "${ep.title}" as a new playable series in Discover.`
        : `Added "${ep.title}" to ${existingShow?.title}.`
    );
    setError('');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 md:px-8">
      <div className="flex flex-col gap-2 border-b border-white/10 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
            Creator Studio
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Draft serialized episodes, cast voice profiles, trigger foley cues, and publish straight to the player.
          </p>
        </div>
        <button
          onClick={handlePublish}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-violet-500 px-5 text-sm font-semibold text-white transition-colors hover:bg-violet-400"
        >
          Publish Episode
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}
      {publishedMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          {publishedMsg}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
        {/* Left: Series & AI Prompt Brief */}
        <div className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div>
            <label className="text-xs font-medium text-zinc-300">Target Series</label>
            <select
              value={targetShowId}
              onChange={(e) => setTargetShowId(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f0f15] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
            >
              {shows.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
              <option value="new">+ Create New Series</option>
            </select>
          </div>

          {targetShowId === 'new' && (
            <div className="space-y-4 border-t border-white/10 pt-4">
              <div>
                <label className="text-xs font-medium text-zinc-300">New Series Title</label>
                <input
                  value={seriesTitle}
                  onChange={(e) => setSeriesTitle(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f0f15] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-zinc-300">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as Language)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f0f15] px-3 text-sm text-white"
                  >
                    <option value="en">English</option>
                    <option value="te">Telugu</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-zinc-300">Genre</label>
                  <select
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f0f15] px-3 text-sm text-white"
                  >
                    <option>Thriller</option>
                    <option>Fantasy</option>
                    <option>Mystery</option>
                    <option>Horror</option>
                    <option>Sci-Fi</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-zinc-300">Ambient Mood Bed</label>
            <select
              value={mood}
              onChange={(e) => setMood(e.target.value as MoodBed)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f0f15] px-3 text-sm text-white"
            >
              <option value="noir">Noir Rain</option>
              <option value="mystic">Mystic</option>
              <option value="tension">Tension</option>
              <option value="horror">Horror</option>
              <option value="royal">Royal</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-300">Episode Premise</label>
            <textarea
              rows={3}
              value={premise}
              onChange={(e) => setPremise(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0f0f15] p-3 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-300">Cliffhanger Goal</label>
            <input
              value={cliffhanger}
              onChange={(e) => setCliffhanger(e.target.value)}
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f0f15] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
            />
          </div>

          <button
            onClick={() => void handleGenerate()}
            disabled={generating}
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-violet-400/50 bg-violet-500/15 px-4 text-sm font-medium text-violet-100 transition-colors hover:bg-violet-500/25 disabled:opacity-50"
          >
            {generating ? 'Drafting script...' : 'Generate Script Draft'}
          </button>
        </div>

        {/* Right: Editable Multi-Voice Script Timeline */}
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-zinc-300">Episode Title</label>
              <input
                value={episodeTitle}
                onChange={(e) => setEpisodeTitle(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-white/[0.03] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-300">9:16 Hook Line</label>
              <input
                value={hookLine}
                onChange={(e) => setHookLine(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-white/[0.03] px-3 text-sm text-white focus:border-violet-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            {lines.map((line, index) => (
              <div
                key={line.id}
                className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs tabular-nums text-zinc-500">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <input
                    value={line.speaker}
                    onChange={(e) => handleUpdateLine(line.id, { speaker: e.target.value })}
                    placeholder="Speaker"
                    className="h-9 w-28 rounded-lg border border-white/10 bg-[#0f0f15] px-2.5 text-xs text-white"
                  />
                  <select
                    value={line.voiceProfile}
                    onChange={(e) => handleUpdateLine(line.id, { voiceProfile: e.target.value })}
                    className="h-9 rounded-lg border border-white/10 bg-[#0f0f15] px-2.5 text-xs text-zinc-200"
                  >
                    {VOICE_PROFILES.map((vp) => (
                      <option key={vp} value={vp}>
                        {vp}
                      </option>
                    ))}
                  </select>
                  <select
                    value={line.sfx ?? 'none'}
                    onChange={(e) =>
                      handleUpdateLine(line.id, { sfx: e.target.value as SfxKey })
                    }
                    className="h-9 rounded-lg border border-white/10 bg-[#0f0f15] px-2.5 text-xs text-zinc-200"
                  >
                    {SFX_OPTIONS.map((sfx) => (
                      <option key={sfx} value={sfx}>
                        SFX: {sfx}
                      </option>
                    ))}
                  </select>

                  <div className="ml-auto flex items-center gap-1">
                    {line.sfx && line.sfx !== 'none' && (
                      <button
                        onClick={() => audioEngine.playSfx(line.sfx!, 0.7)}
                        aria-label="Test SFX"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handlePreviewLine(line)}
                      aria-label="Preview voice line"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-violet-300 hover:bg-violet-500/15"
                    >
                      <Play className="h-4 w-4 fill-current" />
                    </button>
                    <button
                      onClick={() => handleRemoveLine(line.id)}
                      aria-label="Delete line"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={line.text}
                  onChange={(e) => handleUpdateLine(line.id, { text: e.target.value })}
                  placeholder="Write spoken dialogue..."
                  className="w-full rounded-xl border border-white/10 bg-[#0f0f15] p-3 text-sm leading-relaxed text-zinc-100 focus:border-violet-400 focus:outline-none"
                />
              </div>
            ))}
          </div>

          <button
            onClick={handleAddLine}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-dashed border-white/20 px-4 text-sm text-zinc-300 transition-colors hover:border-white/40 hover:text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Add Dialogue Line</span>
          </button>
        </div>
      </div>
    </div>
  );
}
