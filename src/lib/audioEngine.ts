import { MoodBed, SfxKey } from '../types/katha';

class KathaAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private bgmOscs: OscillatorNode[] = [];
  private bgmNoise: AudioBufferSourceNode | null = null;
  private currentMood: MoodBed | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public startBgm(mood: MoodBed, volume: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.currentMood === mood && this.bgmGain) {
      this.setBgmVolume(volume);
      return;
    }

    this.stopBgm();
    this.currentMood = mood;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0, Math.min(1, volume)) * 0.14, ctx.currentTime);
    gain.connect(ctx.destination);
    this.bgmGain = gain;

    // Gentle chord base tailored to drama mood
    const moodFreqs: Record<MoodBed, [number, number]> = {
      noir: [110, 164.81],
      mystic: [130.81, 196.0],
      tension: [98.0, 146.83],
      horror: [73.42, 77.78],
      royal: [146.83, 220.0],
    };
    const [f1, f2] = moodFreqs[mood];

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = mood === 'horror' ? 360 : 540;
    filter.connect(gain);

    [f1, f2].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = idx === 0 ? 0.5 : 0.28;
      osc.connect(og);
      og.connect(filter);
      osc.start();
      this.bgmOscs.push(osc);
    });

    // Subtle rain / room tone texture
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.25;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = mood === 'noir' ? 900 : 500;
    nFilter.Q.value = 0.7;
    const nGain = ctx.createGain();
    nGain.gain.value = mood === 'noir' ? 0.22 : 0.09;
    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(gain);
    noise.start();
    this.bgmNoise = noise;
  }

  public setBgmVolume(volume: number) {
    if (!this.bgmGain || !this.ctx) return;
    const target = Math.max(0, Math.min(1, volume)) * 0.14;
    this.bgmGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  public stopBgm() {
    this.bgmOscs.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // ignore stopped oscillators
      }
    });
    this.bgmOscs = [];
    if (this.bgmNoise) {
      try {
        this.bgmNoise.stop();
        this.bgmNoise.disconnect();
      } catch {
        // ignore
      }
      this.bgmNoise = null;
    }
    if (this.bgmGain) {
      try {
        this.bgmGain.disconnect();
      } catch {
        // ignore
      }
      this.bgmGain = null;
    }
    this.currentMood = null;
  }

  public playSfx(sfx: SfxKey, volume = 0.7) {
    if (!sfx || sfx === 'none' || volume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = Math.min(1, volume) * 0.35;
    master.connect(ctx.destination);

    if (sfx === 'chime') {
      [523.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        g.gain.setValueAtTime(0.001, now + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.35, now + i * 0.08 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.9);
        osc.connect(g);
        g.connect(master);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.95);
      });
    } else if (sfx === 'levelup') {
      [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        g.gain.setValueAtTime(0.3, now + i * 0.07);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.45);
        osc.connect(g);
        g.connect(master);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.5);
      });
    } else if (sfx === 'heartbeat') {
      [0, 0.24].forEach((delay) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(72, now + delay);
        osc.frequency.exponentialRampToValueAtTime(34, now + delay + 0.16);
        g.gain.setValueAtTime(0.9, now + delay);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.2);
        osc.connect(g);
        g.connect(master);
        osc.start(now + delay);
        osc.stop(now + delay + 0.22);
      });
    } else if (sfx === 'door') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(140, now + 0.55);
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 320;
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(flt);
      flt.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.7);
    } else if (sfx === 'thunder' || sfx === 'rain') {
      const len = ctx.sampleRate * (sfx === 'thunder' ? 1.4 : 0.8);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = sfx === 'thunder' ? 'lowpass' : 'bandpass';
      flt.frequency.value = sfx === 'thunder' ? 180 : 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.65, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (sfx === 'thunder' ? 1.35 : 0.75));
      src.connect(flt);
      flt.connect(g);
      g.connect(master);
      src.start(now);
    }
  }

  public speakLine(
    text: string,
    language: 'en' | 'te',
    voiceProfile: string,
    volume: number,
    rate: number,
    onEnd: () => void
  ) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      globalThis.setTimeout(onEnd, Math.max(2000, text.length * 55));
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.volume = Math.max(0, Math.min(1, volume));
    utterance.rate = Math.max(0.7, Math.min(1.5, rate));
    utterance.lang = language === 'te' ? 'te-IN' : 'en-IN';

    // Gentle pitch casting per voice profile
    const profilePitch: Record<string, number> = {
      'Deep Baritone': 0.82,
      'Commanding Bass': 0.75,
      'Ancient Elder': 0.78,
      'Horror Whisper': 0.88,
      'Poised Female': 1.12,
      'Sharp Alto': 1.08,
      'Youthful Hero': 1.05,
      'Crisp System AI': 1.0,
    };
    utterance.pitch = profilePitch[voiceProfile] ?? 1.0;

    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) =>
      language === 'te' ? v.lang.toLowerCase().startsWith('te') : v.lang.toLowerCase().startsWith('en')
    );
    if (match) utterance.voice = match;

    utterance.onend = () => onEnd();
    utterance.onerror = () => onEnd();
    window.speechSynthesis.speak(utterance);
  }

  public stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}

export const audioEngine = new KathaAudioEngine();
