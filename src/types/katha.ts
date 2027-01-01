export type Language = 'en' | 'te';

export type SfxKey = 'none' | 'door' | 'thunder' | 'heartbeat' | 'chime' | 'levelup' | 'rain';

export type MoodBed = 'noir' | 'mystic' | 'tension' | 'horror' | 'royal';

export type VoiceProfile =
  | 'Balanced Narrator'
  | 'Deep Baritone'
  | 'Youthful Hero'
  | 'Tense Thriller'
  | 'Horror Whisper'
  | 'Commanding Bass'
  | 'Poised Female'
  | 'Ancient Elder'
  | 'Crisp System AI'
  | 'Heroic Prince'
  | 'Sharp Alto';

export interface ScriptLine {
  id: string;
  speaker: string;
  voiceProfile: VoiceProfile | string;
  text: string;
  sfx?: SfxKey;
}

export interface TwistChoice {
  id: string;
  label: string;
  costCoins: number;
  endingTitle: string;
  endingSummary: string;
  endingLines: ScriptLine[];
}

export interface Episode {
  id: string;
  number: number;
  title: string;
  durationLabel: string;
  mood: MoodBed;
  hookLine: string;
  lines: ScriptLine[];
  choices?: TwistChoice[];
  isUserDraft?: boolean;
}

export interface CharacterPersona {
  name: string;
  role: string;
  greeting: string;
}

export interface Show {
  id: string;
  title: string;
  subtitle: string;
  language: Language;
  genre: string;
  rating: string;
  episodesCount: number;
  listensLabel: string;
  synopsis: string;
  coverUrl?: string;
  posterTheme: {
    from: string;
    via: string;
    to: string;
    accent: string;
    motif: 'contract' | 'chandrahasa' | 'default';
  };
  character: CharacterPersona;
  episodes: Episode[];
  isInteractive?: boolean;
}

export interface SavedQuote {
  id: string;
  showId: string;
  showTitle: string;
  episodeTitle: string;
  speaker: string;
  text: string;
  savedAt: string;
}

export interface HistoryItem {
  showId: string;
  episodeId: string;
  lineIndex: number;
  updatedAt: string;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface CommunityPoll {
  id: string;
  showTitle: string;
  question: string;
  options: PollOption[];
}

export interface EpisodeComment {
  id: string;
  showId: string;
  showTitle: string;
  author: string;
  text: string;
  createdAt: string;
  likes: number;
}

export interface MixerLevels {
  voiceVolume: number;
  bgmVolume: number;
  sfxVolume: number;
  playbackRate: number;
}

export type ActiveTab = 'discover' | 'library' | 'studio' | 'community';
