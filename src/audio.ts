import { createAudio, type AudioManager } from './localAudio';

export class SoundController {
  private manager: AudioManager;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmActive = false;

  // Pleasant C-major pentatonic melody for classroom-friendly science karuta
  private readonly melody = [
    523.25, 659.25, 783.99, 659.25,
    587.33, 659.25, 523.25, 0,
    659.25, 783.99, 880.0, 783.99,
    659.25, 587.33, 523.25, 0,
  ];

  private readonly bass = [
    261.63, 0, 196.0, 0,
    220.0, 0, 196.0, 0,
    174.61, 0, 220.0, 0,
    196.0, 0, 261.63, 0,
  ];

  constructor(initialMuted = false) {
    this.manager = createAudio({
      bgmVolume: 0.22,
      sfxVolume: 0.55,
      muted: initialMuted,
      muteStorageKey: 'rikaruta_muted_v1',
    });
  }

  public unlock(): void {
    this.manager.unlock();
    if (!this.bgmActive) {
      this.startBgm();
    }
  }

  public isMuted(): boolean {
    return this.manager.isMuted();
  }

  public toggleMute(): boolean {
    const muted = this.manager.toggleMute();
    return muted;
  }

  public setMuted(muted: boolean): void {
    this.manager.setMuted(muted);
  }

  public startBgm(): void {
    if (this.bgmActive) return;
    this.bgmActive = true;
    const playStep = () => {
      if (!this.bgmActive) return;
      const ctx = this.manager.context;
      const bgmGain = this.manager.bgmGain;
      if (ctx && bgmGain && ctx.state === 'running' && !this.manager.isMuted()) {
        const now = ctx.currentTime;
        const note = this.melody[this.bgmStep % this.melody.length];
        const bassNote = this.bass[this.bgmStep % this.bass.length];

        if (note > 0) {
          this.scheduleTone(ctx, bgmGain, note, now, 0.24, 'triangle', 0.22);
        }
        if (bassNote > 0) {
          this.scheduleTone(ctx, bgmGain, bassNote, now, 0.36, 'sine', 0.16);
        }
        this.bgmStep = (this.bgmStep + 1) % this.melody.length;
      }
      this.bgmTimer = window.setTimeout(playStep, 380);
    };
    playStep();
  }

  public stopBgm(): void {
    this.bgmActive = false;
    if (this.bgmTimer !== null) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public playTap(): void {
    this.withSfx((ctx, gain, now) => {
      this.scheduleTone(ctx, gain, 680, now, 0.06, 'sine', 0.35);
      this.scheduleTone(ctx, gain, 920, now + 0.02, 0.05, 'triangle', 0.2);
    });
  }

  public playCorrect(streak = 1): void {
    this.withSfx((ctx, gain, now) => {
      // Crisp rising chord + sparkle harmonic that lifts slightly with combos
      const pitchBoost = streak >= 3 ? 1.122 : streak === 2 ? 1.059 : 1;
      this.scheduleTone(ctx, gain, 523.25 * pitchBoost, now, 0.11, 'triangle', 0.45);
      this.scheduleTone(ctx, gain, 659.25 * pitchBoost, now + 0.065, 0.13, 'triangle', 0.45);
      this.scheduleTone(ctx, gain, 783.99 * pitchBoost, now + 0.125, 0.16, 'triangle', 0.42);
      this.scheduleTone(ctx, gain, 1046.5 * pitchBoost, now + 0.18, 0.3, 'sine', 0.5);
      if (streak >= 2) {
        this.scheduleTone(ctx, gain, 1318.5 * pitchBoost, now + 0.23, 0.24, 'sine', 0.32);
      }
      if (streak >= 3) {
        this.scheduleTone(ctx, gain, 1567.98 * pitchBoost, now + 0.28, 0.28, 'sine', 0.34);
      }
    });
  }

  public playWrong(): void {
    this.withSfx((ctx, gain, now) => {
      this.scheduleTone(ctx, gain, 240, now, 0.16, 'sawtooth', 0.22);
      this.scheduleTone(ctx, gain, 185, now + 0.12, 0.22, 'sawtooth', 0.22);
    });
  }

  public playRoundClear(): void {
    this.withSfx((ctx, gain, now) => {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this.scheduleTone(ctx, gain, f, now + i * 0.09, 0.22, 'triangle', 0.4);
      });
    });
  }

  public playVictory(): void {
    this.withSfx((ctx, gain, now) => {
      const notes = [523.25, 659.25, 783.99, 659.25, 783.99, 1046.5];
      const times = [0, 0.1, 0.2, 0.32, 0.42, 0.55];
      notes.forEach((f, i) => {
        this.scheduleTone(ctx, gain, f, now + times[i], i === 5 ? 0.5 : 0.15, 'triangle', 0.45);
      });
    });
  }

  private withSfx(fn: (ctx: AudioContext, gain: GainNode, now: number) => void): void {
    this.manager.unlock();
    const ctx = this.manager.context;
    const gain = this.manager.sfxGain;
    if (!ctx || !gain || this.manager.isMuted()) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    fn(ctx, gain, ctx.currentTime);
  }

  private scheduleTone(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
  ): void {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(env);
    env.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}
