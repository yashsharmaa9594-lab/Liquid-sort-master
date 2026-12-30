/**
 * Pure Web Audio API synthesized sound engine — zero external assets.
 * Automatically unlocks on the first user gesture.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 1.2);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      // Soft pink-ish filtered noise for realistic liquid sound
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.12) * 0.65;
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  /** Soft glassy bottle pick-up clink */
  playTap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1320, now);
    osc2.frequency.exponentialRampToValueAtTime(1760, now + 0.05);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.22, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);

    osc.connect(gain);
    osc2.connect(g2);
    g2.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.13);
    osc2.stop(now + 0.13);
  }

  /** Lower muted clink when setting a bottle back down */
  playDeselect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.08);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Subtle double-buzz error sound on invalid move */
  playError(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const playBuzz = (offset: number, startFreq: number, endFreq: number) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(startFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + offset + 0.065);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now + offset);

      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.085, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.075);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + offset);
      osc.stop(now + offset + 0.085);
    };

    playBuzz(0, 165, 132);
    playBuzz(0.085, 145, 110);
  }

  /** Realistic liquid pouring sound scaled by number of layers poured */
  playPour(layers: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const duration = Math.min(0.55, 0.24 + layers * 0.075);

    // Filtered noise stream
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.setValueAtTime(3.2, now);
    band.frequency.setValueAtTime(480, now);
    band.frequency.linearRampToValueAtTime(980 + layers * 80, now + duration);

    const streamGain = ctx.createGain();
    streamGain.gain.setValueAtTime(0.001, now);
    streamGain.gain.linearRampToValueAtTime(0.18, now + 0.04);
    streamGain.gain.setValueAtTime(0.16, now + Math.max(0.08, duration - 0.08));
    streamGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(band);
    band.connect(streamGain);
    streamGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);

    // Soft bubbling droplet glugs rising as bottle fills
    const bubbleCount = Math.max(2, Math.min(6, layers + 2));
    for (let i = 0; i < bubbleCount; i++) {
      const t = now + 0.04 + (i / bubbleCount) * (duration - 0.08);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const baseFreq = 260 + i * 68 + Math.random() * 45;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * 0.78, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, t + 0.045);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.055);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  /** Crystalline 3-note chime when a single bottle finishes all 4 matching layers */
  playTubeComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 783.99, 1174.66]; // D5, G5, D6

    notes.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  /** Joyful ascending celebration chord on level victory */
  playWin(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51]; // C5 E5 G5 B5 C6 E6

    notes.forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const g2 = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, t);
      g2.gain.setValueAtTime(0.14, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.72);

      osc.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.75);
      osc2.stop(t + 0.75);
    });
  }

  /** Subtle pop when adding an extra helper tube */
  playExtraTube(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.2);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }
}

export const soundEngine = new SoundEngine();
