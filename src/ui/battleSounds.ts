import type { NexianElement } from "../core/types/Types";

/**
 * Battle sound effects synthesized with WebAudio — no audio files
 * (Humberto, 23/12: "precisa de ter efeitos sonoros. tem como
 * colocar?"). Medieval-dark palette: deep impacts, elemental timbres,
 * card condensation shimmer, metal partner-defense, short epic
 * evolution rise. Contained volume, mute remembered in localStorage,
 * context created/resumed only after a user gesture (browser policy),
 * and every failure is swallowed — sound never breaks the battle.
 */

export type BattleSoundKind =
  | "click"
  | "physical"
  | "heal"
  | "card"
  | "defend"
  | "evolution"
  | "victory"
  | "defeat"
  | "draw"
  | "pass"
  | "dodge";

const MUTE_KEY = "nexus-battle-sound-muted";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

export function isSoundMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* storage unavailable — mute just won't persist */
  }
}

/** Create/resume the context. Call from a user gesture. */
export function unlockAudio(): void {
  try {
    if (typeof window === "undefined") return;
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.32; // contained volume
      master.connect(ctx.destination);
      const len = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  } catch {
    /* no audio — battle goes on silently */
  }
}

interface ToneOpts {
  from: number;
  to?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}

function tone({ from, to, dur, type = "sine", gain = 0.5, delay = 0 }: ToneOpts) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== undefined)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

interface NoiseOpts {
  dur: number;
  filterFrom: number;
  filterTo?: number;
  type?: BiquadFilterType;
  gain?: number;
  delay?: number;
  q?: number;
}

function noise({
  dur,
  filterFrom,
  filterTo,
  type = "lowpass",
  gain = 0.4,
  delay = 0,
  q = 0.8,
}: NoiseOpts) {
  if (!ctx || !master || !noiseBuffer) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(filterFrom, t0);
  if (filterTo !== undefined)
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(30, filterTo),
      t0 + dur
    );
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0, Math.random() * 0.5);
  src.stop(t0 + dur + 0.05);
}

/** Deep body impact: sub thump + filtered noise burst. */
function impact(delay = 0, weight = 1) {
  tone({ from: 130, to: 42, dur: 0.32, type: "sine", gain: 0.9 * weight, delay });
  noise({ dur: 0.18, filterFrom: 900, filterTo: 180, gain: 0.5 * weight, delay });
}

const ELEMENT_SOUNDS: Record<NexianElement, () => void> = {
  fire: () => {
    noise({ dur: 0.55, filterFrom: 2400, filterTo: 320, gain: 0.42 });
    noise({ dur: 0.3, filterFrom: 3800, filterTo: 900, type: "bandpass", gain: 0.22, delay: 0.08, q: 2 });
    impact(0.34, 0.8);
  },
  water: () => {
    tone({ from: 620, to: 210, dur: 0.42, type: "sine", gain: 0.34 });
    noise({ dur: 0.5, filterFrom: 1600, filterTo: 420, type: "bandpass", gain: 0.3, q: 1.4 });
    impact(0.36, 0.6);
  },
  earth: () => {
    tone({ from: 92, to: 36, dur: 0.5, type: "sine", gain: 1 });
    noise({ dur: 0.42, filterFrom: 520, filterTo: 110, gain: 0.55, delay: 0.03 });
    noise({ dur: 0.2, filterFrom: 240, filterTo: 90, gain: 0.4, delay: 0.22 });
  },
  wind: () => {
    noise({ dur: 0.55, filterFrom: 500, filterTo: 2600, type: "bandpass", gain: 0.34, q: 3 });
    noise({ dur: 0.4, filterFrom: 2400, filterTo: 700, type: "bandpass", gain: 0.24, delay: 0.18, q: 3 });
    impact(0.4, 0.55);
  },
  ice: () => {
    [1568, 2093, 2637].forEach((f, i) =>
      tone({ from: f, dur: 0.34, type: "triangle", gain: 0.2, delay: i * 0.07 })
    );
    noise({ dur: 0.3, filterFrom: 5200, filterTo: 2400, type: "highpass", gain: 0.16, delay: 0.05 });
    impact(0.36, 0.6);
  },
  lightning: () => {
    tone({ from: 1900, to: 140, dur: 0.28, type: "sawtooth", gain: 0.2 });
    noise({ dur: 0.32, filterFrom: 6000, filterTo: 900, type: "highpass", gain: 0.34 });
    impact(0.3, 0.85);
  },
  forest: () => {
    [392, 523, 659].forEach((f, i) =>
      tone({ from: f, dur: 0.4, type: "triangle", gain: 0.26, delay: i * 0.09 })
    );
    noise({ dur: 0.45, filterFrom: 900, filterTo: 380, type: "bandpass", gain: 0.14, q: 1.2 });
    impact(0.38, 0.5);
  },
  light: () => {
    [880, 1320, 1760].forEach((f, i) =>
      tone({ from: f, dur: 0.6, type: "sine", gain: 0.2, delay: i * 0.06 })
    );
    impact(0.38, 0.55);
  },
  darkness: () => {
    tone({ from: 110, to: 55, dur: 0.7, type: "sawtooth", gain: 0.16 });
    tone({ from: 116, to: 58, dur: 0.7, type: "sawtooth", gain: 0.16 });
    noise({ dur: 0.6, filterFrom: 700, filterTo: 160, gain: 0.3 });
    impact(0.4, 0.9);
  },
};

export function playElementSound(element: NexianElement): void {
  if (isSoundMuted()) return;
  try {
    unlockAudio();
    ELEMENT_SOUNDS[element]?.();
  } catch {
    /* silent */
  }
}

export function playBattleSound(kind: BattleSoundKind): void {
  if (isSoundMuted()) return;
  try {
    unlockAudio();
    switch (kind) {
      case "click":
        tone({ from: 740, to: 520, dur: 0.07, type: "triangle", gain: 0.16 });
        break;
      case "physical":
        noise({ dur: 0.16, filterFrom: 3000, filterTo: 700, type: "bandpass", gain: 0.2, q: 1.6 });
        impact(0.3, 1);
        break;
      case "heal":
        [523, 659, 784].forEach((f, i) =>
          tone({ from: f, dur: 0.55, type: "sine", gain: 0.22, delay: i * 0.11 })
        );
        break;
      case "card":
        // Condensation: rising shimmer + soft seal thump.
        [1175, 1568, 2093].forEach((f, i) =>
          tone({ from: f, dur: 0.42, type: "triangle", gain: 0.16, delay: 0.12 + i * 0.09 })
        );
        noise({ dur: 0.4, filterFrom: 900, filterTo: 3400, type: "bandpass", gain: 0.14, q: 2.4 });
        tone({ from: 220, to: 110, dur: 0.3, type: "sine", gain: 0.4, delay: 0.42 });
        break;
      case "defend":
        // Metal interpose: clang harmonics over the impact.
        [620, 930, 1480].forEach((f) =>
          tone({ from: f, dur: 0.5, type: "square", gain: 0.07, delay: 0.28 })
        );
        impact(0.28, 0.9);
        break;
      case "evolution":
        [196, 262, 330, 392, 523].forEach((f, i) =>
          tone({ from: f, dur: 0.85, type: "triangle", gain: 0.3, delay: i * 0.13 })
        );
        tone({ from: 98, to: 196, dur: 1.1, type: "sine", gain: 0.5 });
        noise({ dur: 1, filterFrom: 600, filterTo: 3600, type: "bandpass", gain: 0.12, q: 2 });
        break;
      case "victory":
        [392, 523, 659, 784].forEach((f, i) =>
          tone({ from: f, dur: 0.8, type: "triangle", gain: 0.34, delay: i * 0.16 })
        );
        tone({ from: 131, dur: 1.1, type: "sine", gain: 0.45, delay: 0.48 });
        break;
      case "defeat":
        [392, 330, 262, 196].forEach((f, i) =>
          tone({ from: f, dur: 0.85, type: "triangle", gain: 0.3, delay: i * 0.2 })
        );
        tone({ from: 82, to: 55, dur: 1.2, type: "sine", gain: 0.5, delay: 0.4 });
        break;
      case "draw":
        [330, 330].forEach((f, i) =>
          tone({ from: f, dur: 0.6, type: "triangle", gain: 0.28, delay: i * 0.28 })
        );
        break;
      case "dodge":
        // Wind whoosh as the strike slips past — no impact.
        noise({ dur: 0.34, filterFrom: 600, filterTo: 3200, type: "bandpass", gain: 0.3, delay: 0.24, q: 2.6 });
        noise({ dur: 0.26, filterFrom: 3200, filterTo: 800, type: "bandpass", gain: 0.18, delay: 0.44, q: 2.6 });
        break;
      case "pass":
        tone({ from: 440, to: 330, dur: 0.16, type: "triangle", gain: 0.12 });
        break;
    }
  } catch {
    /* silent */
  }
}
