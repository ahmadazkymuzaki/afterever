export class MansionAudioManager {
  private audio: HTMLAudioElement | null = null;
  private isMuted = false;
  private volume = 0.65;
  private loop = true;
  private currentUrl: string | null = null;
  private wasPlayingBeforeHide = false;
  private onStateChange?: (playing: boolean, muted: boolean) => void;

  configure(
    url: string | null,
    options: { volume?: number; loop?: boolean; onStateChange?: (playing: boolean, muted: boolean) => void }
  ) {
    this.volume = typeof options.volume === "number" ? Math.min(1, Math.max(0, options.volume)) : 0.65;
    this.loop = options.loop ?? true;
    this.onStateChange = options.onStateChange;

    if (typeof window === "undefined") return;
    if (!url) {
      this.stop();
      this.currentUrl = null;
      return;
    }

    if (this.audio && this.currentUrl === url) {
      this.audio.volume = this.isMuted ? 0 : this.volume;
      this.audio.loop = this.loop;
      return;
    }

    this.stop();
    this.currentUrl = url;
    const el = new Audio(url);
    el.loop = this.loop;
    el.preload = "metadata";
    el.volume = this.isMuted ? 0 : this.volume;
    this.audio = el;
  }

  async playOnUserGesture(startSeconds = 0): Promise<boolean> {
    if (!this.audio) return false;
    try {
      if (startSeconds > 0 && Number.isFinite(startSeconds) && this.audio.currentTime < 1) {
        this.audio.currentTime = startSeconds;
      }
      this.audio.muted = this.isMuted;
      this.audio.volume = this.isMuted ? 0 : this.volume;
      await this.audio.play();
      this.onStateChange?.(true, this.isMuted);
      return true;
    } catch {
      this.onStateChange?.(false, this.isMuted);
      return false;
    }
  }

  async togglePlay(): Promise<boolean> {
    if (!this.audio) return false;
    if (!this.audio.paused) {
      this.audio.pause();
      this.onStateChange?.(false, this.isMuted);
      return false;
    }
    return this.playOnUserGesture();
  }

  toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.audio) {
      this.audio.muted = this.isMuted;
      this.audio.volume = this.isMuted ? 0 : this.volume;
    }
    this.onStateChange?.(this.isPlaying(), this.isMuted);
    return this.isMuted;
  }

  isPlaying(): boolean {
    return Boolean(this.audio && !this.audio.paused);
  }

  handleVisibilityChange(visible: boolean) {
    if (!this.audio) return;
    if (!visible) {
      this.wasPlayingBeforeHide = !this.audio.paused;
      if (this.wasPlayingBeforeHide) {
        this.audio.pause();
        this.onStateChange?.(false, this.isMuted);
      }
    } else if (this.wasPlayingBeforeHide && !this.isMuted) {
      this.wasPlayingBeforeHide = false;
      void this.playOnUserGesture();
    }
  }

  playInteractionChime(kind: "door" | "select" = "select") {
    if (this.isMuted || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const freqs = kind === "door" ? [523.25, 659.25] : [698.46, 880];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + idx * 0.06);
        gain.gain.setValueAtTime(0.035, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.26);
      });
      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 600);
    } catch {
      // ignore synthesized feedback failures
    }
  }

  stop() {
    if (this.audio) {
      this.audio.pause();
      this.audio.src = "";
      this.audio = null;
    }
    this.onStateChange?.(false, this.isMuted);
  }
}

export const mansionAudioManager = new MansionAudioManager();
