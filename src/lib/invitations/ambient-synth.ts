"use client";

/**
 * Polyphonic Web Audio API ambient synthesizer for EverAfter's built-in
 * royalty-free music library (`everafter-lib:<id>`).
 * Works cleanly offline with zero external audio copyright or network failures.
 */

interface TrackPattern {
  tempoMs: number;
  waveform: OscillatorType;
  subWaveform: OscillatorType;
  chords: number[][];
  filterHz: number;
}

const TRACK_PATTERNS: Record<string, TrackPattern> = {
  "everafter-lib:eternal-vow": {
    // Warm romantic piano/pad in C major / A minor
    tempoMs: 780,
    waveform: "triangle",
    subWaveform: "sine",
    filterHz: 1400,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G
    ],
  },
  "everafter-lib:garden-waltz": {
    // Gentle spring waltz arpeggio in D major
    tempoMs: 620,
    waveform: "sine",
    subWaveform: "triangle",
    filterHz: 1800,
    chords: [
      [293.66, 369.99, 440.0, 587.33],
      [246.94, 293.66, 369.99, 493.88],
      [196.0, 246.94, 293.66, 440.0],
      [220.0, 277.18, 329.63, 440.0],
    ],
  },
  "everafter-lib:gamelan-serenade": {
    // Peaceful Javanese Pelog-inspired warm bronze chimes
    tempoMs: 700,
    waveform: "sine",
    subWaveform: "sine",
    filterHz: 2100,
    chords: [
      [261.63, 311.13, 392.0, 523.25],
      [293.66, 349.23, 440.0, 587.33],
      [261.63, 392.0, 493.88, 523.25],
      [196.0, 293.66, 392.0, 493.88],
    ],
  },
  "everafter-lib:midnight-piano": {
    // Cinematic slow nocturne in Eb / Cm
    tempoMs: 880,
    waveform: "triangle",
    subWaveform: "sine",
    filterHz: 1150,
    chords: [
      [261.63, 311.13, 392.0, 466.16],
      [207.65, 261.63, 311.13, 392.0],
      [155.56, 233.08, 311.13, 392.0],
      [196.0, 233.08, 293.66, 392.0],
    ],
  },
  "everafter-lib:celestial-harp": {
    // Shimmering dreamy harp / pad
    tempoMs: 650,
    waveform: "sine",
    subWaveform: "triangle",
    filterHz: 2400,
    chords: [
      [329.63, 415.3, 493.88, 659.25],
      [277.18, 329.63, 415.3, 554.37],
      [220.0, 277.18, 329.63, 440.0],
      [246.94, 311.13, 369.99, 493.88],
    ],
  },
  "everafter-lib:acoustic-breeze": {
    // Warm acoustic sunlit progression in G
    tempoMs: 680,
    waveform: "triangle",
    subWaveform: "sine",
    filterHz: 1650,
    chords: [
      [196.0, 246.94, 293.66, 392.0],
      [164.81, 246.94, 293.66, 329.63],
      [261.63, 329.63, 392.0, 523.25],
      [293.66, 369.99, 440.0, 587.33],
    ],
  },
  "everafter-lib:soft-strings": {
    // Gentle Romantic Slow Strings Pad in F
    tempoMs: 900,
    waveform: "sine",
    subWaveform: "sine",
    filterHz: 1200,
    chords: [
      [174.61, 220.0, 261.63, 349.23],
      [146.83, 220.0, 261.63, 329.63],
      [196.0, 233.08, 293.66, 392.0],
      [130.81, 196.0, 261.63, 329.63],
    ],
  },
  "everafter-lib:islamic-nasheed-pad": {
    // Peaceful Spiritual Oud/Flute-inspired Hijaz/Dorian warm contemplation (no percussion)
    tempoMs: 840,
    waveform: "sine",
    subWaveform: "sine",
    filterHz: 1100,
    chords: [
      [220.0, 261.63, 329.63, 440.0],
      [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [164.81, 207.65, 246.94, 329.63],
    ],
  },
  "everafter-lib:alpine-dawn": {
    // Misty high-altitude open fifths and soft warm piano shimmer
    tempoMs: 920,
    waveform: "sine",
    subWaveform: "triangle",
    filterHz: 1350,
    chords: [
      [220.0, 329.63, 440.0, 493.88],
      [174.61, 261.63, 349.23, 440.0],
      [196.0, 293.66, 392.0, 493.88],
      [261.63, 329.63, 392.0, 523.25],
    ],
  },
  "everafter-lib:rainforest-canopy": {
    // Tranquil warm emerald forest acoustic & airy pad progression
    tempoMs: 760,
    waveform: "triangle",
    subWaveform: "sine",
    filterHz: 1550,
    chords: [
      [196.0, 293.66, 369.99, 440.0],
      [164.81, 246.94, 329.63, 392.0],
      [220.0, 293.66, 369.99, 493.88],
      [246.94, 329.63, 392.0, 587.33],
    ],
  },
};

export class AmbientMusicSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private volume = 0.65;
  private playing = false;
  private trackId = "everafter-lib:eternal-vow";

  public play(trackId: string, volume = 0.65): boolean {
    if (typeof window === "undefined") return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    this.trackId = TRACK_PATTERNS[trackId] ? trackId : "everafter-lib:eternal-vow";
    this.volume = Math.min(1, Math.max(0, volume));

    if (!this.ctx || this.ctx.state === "closed") {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume * 0.28, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }

    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }

    this.playing = true;
    this.triggerStep();
    const pattern = TRACK_PATTERNS[this.trackId] ?? TRACK_PATTERNS["everafter-lib:eternal-vow"]!;
    this.timer = window.setInterval(() => this.triggerStep(), pattern.tempoMs);
    return true;
  }

  private triggerStep() {
    if (!this.playing || !this.ctx || !this.masterGain) return;
    const pattern = TRACK_PATTERNS[this.trackId] ?? TRACK_PATTERNS["everafter-lib:eternal-vow"]!;
    const chordIdx = Math.floor(this.step / 4) % pattern.chords.length;
    const noteIdx = this.step % 4;
    const chord = pattern.chords[chordIdx]!;
    const freq = chord[noteIdx] ?? chord[0]!;
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(pattern.filterHz, now);
    filter.connect(this.masterGain);

    // Lead arpeggio note
    const osc = this.ctx.createOscillator();
    const noteGain = this.ctx.createGain();
    osc.type = pattern.waveform;
    osc.frequency.setValueAtTime(freq, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(0.24, now + 0.06);
    noteGain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

    osc.connect(noteGain);
    noteGain.connect(filter);
    osc.start(now);
    osc.stop(now + 1.5);

    // Warm root pad on beat 0 of every bar
    if (noteIdx === 0) {
      const bassOsc = this.ctx.createOscillator();
      const bassGain = this.ctx.createGain();
      bassOsc.type = pattern.subWaveform;
      bassOsc.frequency.setValueAtTime((chord[0] ?? 220) / 2, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(0.18, now + 0.25);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
      bassOsc.connect(bassGain);
      bassGain.connect(filter);
      bassOsc.start(now);
      bassOsc.stop(now + 2.9);
    }

    this.step += 1;
  }

  public setVolume(volume: number) {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.28, this.ctx.currentTime, 0.05);
    }
  }

  public pause() {
    this.playing = false;
    if (this.timer !== null && typeof window !== "undefined") {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.ctx.state === "running") {
      void this.ctx.suspend();
    }
  }

  public stop() {
    this.pause();
    this.step = 0;
    if (this.ctx && this.ctx.state !== "closed") {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }

  public isPlaying() {
    return this.playing;
  }
}
