// Self-contained Web Audio manager. No external files or services.
export interface AudioManager {
  context: AudioContext | null;
  bgmGain: GainNode | null;
  sfxGain: GainNode | null;
  unlock(): void;
  isMuted(): boolean;
  toggleMute(): boolean;
  setMuted(muted: boolean): void;
}
export function createAudio(opts: { bgmVolume?: number; sfxVolume?: number; muted?: boolean; muteStorageKey?: string } = {}): AudioManager {
  let ctx: AudioContext | null = null;
  let bgmGain: GainNode | null = null;
  let sfxGain: GainNode | null = null;
  let muted = !!opts.muted;
  try { const v = opts.muteStorageKey ? localStorage.getItem(opts.muteStorageKey) : null; if (v !== null) muted = v === '1'; } catch { /* ignore */ }
  const apply = () => { if (bgmGain && ctx) bgmGain.gain.value = muted ? 0 : (opts.bgmVolume ?? 0.22); if (sfxGain && ctx) sfxGain.gain.value = muted ? 0 : (opts.sfxVolume ?? 0.55); };
  const persist = () => { try { if (opts.muteStorageKey) localStorage.setItem(opts.muteStorageKey, muted ? '1' : '0'); } catch { /* ignore */ } };
  return {
    get context() { return ctx; },
    get bgmGain() { return bgmGain; },
    get sfxGain() { return sfxGain; },
    unlock() {
      if (!ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        bgmGain = ctx.createGain(); bgmGain.connect(ctx.destination);
        sfxGain = ctx.createGain(); sfxGain.connect(ctx.destination);
        apply();
      }
      if (ctx.state === 'suspended') void ctx.resume();
    },
    isMuted: () => muted,
    toggleMute() { muted = !muted; apply(); persist(); return muted; },
    setMuted(m: boolean) { muted = m; apply(); persist(); },
  };
}
