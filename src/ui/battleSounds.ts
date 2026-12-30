import type { NexianElement } from "../core/types/Types";
import type { EffectAnimationKind } from "../core/types/EffectTypes";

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
  | "dodge"
  | "critical"
  | "shield"
  | "defensive"
  | "construction"
  | "star"
  | "levelUp"
  | "metalClick"
  | "forgeFuse"
  | "forgeSuccess"
  | "forgeFail";

const MUTE_KEY = "nexus-battle-sound-muted";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let audioUnlocked = false;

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
  audioUnlocked = true;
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
      // Glue compressor: layered elemental sounds stay even in volume —
      // no element bursts louder than the others (Humberto, 23/12).
      const glue = ctx.createDynamicsCompressor();
      glue.threshold.value = -18;
      glue.knee.value = 18;
      glue.ratio.value = 6;
      glue.attack.value = 0.004;
      glue.release.value = 0.18;
      master.connect(glue).connect(ctx.destination);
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

/**
 * Elemental technique sounds (Humberto, 23/12: "queria que os sons
 * das habilidades fossem especificas para cada elemento"). Each of
 * the 9 elements has its own unmistakable synthesized identity in
 * three beats that follow the choreography: cast (~0s, on the
 * attacker), travel (the projectile crossing the field) and impact
 * (~0.42s, when it lands). Technique grade fattens the sound:
 * Grade I is lean, II adds body and a second layer, III+ adds a sub
 * layer and a longer tail. Everything is synthesized — no files.
 */

/** Random short bursts: fire crackle, ice shards, stone chips. */
function crackle(count: number, delay: number, spread: number, freq: number, gain: number) {
  for (let i = 0; i < count; i++) {
    noise({
      dur: 0.03 + Math.random() * 0.05,
      filterFrom: freq * (0.7 + Math.random() * 0.8),
      type: "bandpass",
      gain: gain * (0.6 + Math.random() * 0.7),
      delay: delay + Math.random() * spread,
      q: 4,
    });
  }
}

/** Pitch-bending blips: water bubbles, forest droplets. */
function blips(count: number, delay: number, base: number, gain: number, rising = true) {
  for (let i = 0; i < count; i++) {
    const f = base * (0.8 + Math.random() * 0.7);
    tone({
      from: f,
      to: rising ? f * 1.9 : f * 0.55,
      dur: 0.09 + Math.random() * 0.06,
      type: "sine",
      gain,
      delay: delay + i * 0.055 + Math.random() * 0.03,
    });
  }
}

type ElementVoice = (power: number, grade: number) => void;

const ELEMENT_SOUNDS: Record<NexianElement, ElementVoice> = {
  // FIRE — ignition snap, crackling flame whoosh, deep crack impact.
  fire: (p, g) => {
    noise({ dur: 0.1, filterFrom: 900, filterTo: 3200, type: "bandpass", gain: 0.2 * p, q: 1.6 }); // ignite
    crackle(7 + g * 4, 0.03, 0.4, 2600, 0.16 * p); // crackling embers
    noise({ dur: 0.55, filterFrom: 2600, filterTo: 300, gain: 0.4 * p, delay: 0.05 }); // flame whoosh
    noise({ dur: 0.34, filterFrom: 4200, filterTo: 900, type: "bandpass", gain: 0.2 * p, delay: 0.1, q: 2 });
    crackle(5 + g * 3, 0.42, 0.22, 1900, 0.2 * p); // impact crackle
    impact(0.42, 0.85 * p);
    if (g >= 2) tone({ from: 98, to: 49, dur: 0.55, type: "sine", gain: 0.5 * p, delay: 0.42 });
  },
  // WATER — bubbling gather, jet/ wave rush, wet splash impact.
  water: (p, g) => {
    blips(4 + g * 2, 0, 480, 0.16 * p); // bubbles gathering
    tone({ from: 700, to: 240, dur: 0.46, type: "sine", gain: 0.3 * p, delay: 0.05 }); // jet bend
    noise({ dur: 0.52, filterFrom: 1800, filterTo: 380, type: "bandpass", gain: 0.32 * p, delay: 0.05, q: 1.3 }); // wave rush
    blips(5 + g * 2, 0.4, 620, 0.14 * p, false); // splash droplets
    noise({ dur: 0.3, filterFrom: 2400, filterTo: 500, type: "bandpass", gain: 0.3 * p, delay: 0.42, q: 1 }); // wet slap
    impact(0.42, 0.55 * p);
    if (g >= 2) noise({ dur: 0.5, filterFrom: 900, filterTo: 240, gain: 0.28 * p, delay: 0.46 });
  },
  // EARTH — sub rumble rising, stones grinding, heavy thud + chips.
  earth: (p, g) => {
    tone({ from: 58, to: 92, dur: 0.4, type: "sine", gain: 0.7 * p }); // rumble rise
    noise({ dur: 0.44, filterFrom: 300, filterTo: 520, gain: 0.4 * p }); // grinding rock
    crackle(4 + g * 2, 0.08, 0.3, 700, 0.18 * p); // stone chips
    tone({ from: 96, to: 34, dur: 0.58, type: "sine", gain: 1 * p, delay: 0.4 }); // heavy thud
    noise({ dur: 0.36, filterFrom: 640, filterTo: 100, gain: 0.55 * p, delay: 0.4 });
    crackle(6 + g * 3, 0.42, 0.3, 900, 0.16 * p); // debris settling
    if (g >= 2) tone({ from: 72, to: 30, dur: 0.7, type: "sine", gain: 0.7 * p, delay: 0.52 });
  },
  // WIND — rising cutting whistle, gust sweep, airy burst impact.
  wind: (p, g) => {
    noise({ dur: 0.5, filterFrom: 420, filterTo: 3400, type: "bandpass", gain: 0.36 * p, q: 4 }); // whistle up
    tone({ from: 1180, to: 2360, dur: 0.42, type: "sine", gain: 0.07 * p, delay: 0.06 }); // blade edge
    noise({ dur: 0.42, filterFrom: 3400, filterTo: 650, type: "bandpass", gain: 0.28 * p, delay: 0.22, q: 3.4 }); // gust sweep
    noise({ dur: 0.26, filterFrom: 1600, filterTo: 420, gain: 0.34 * p, delay: 0.44 }); // burst
    impact(0.44, 0.5 * p);
    if (g >= 2) noise({ dur: 0.5, filterFrom: 600, filterTo: 4200, type: "bandpass", gain: 0.22 * p, delay: 0.12, q: 4 });
  },
  // ICE — crystal chimes gathering, freezing crack, shard shatter.
  ice: (p, g) => {
    [1568, 2093, 2637, 3136].slice(0, 2 + g).forEach((f, i) =>
      tone({ from: f, dur: 0.42, type: "triangle", gain: 0.18 * p, delay: i * 0.06 })
    ); // chimes
    noise({ dur: 0.4, filterFrom: 6400, filterTo: 3000, type: "highpass", gain: 0.13 * p, delay: 0.04 }); // frost hiss
    crackle(6 + g * 3, 0.3, 0.16, 5200, 0.17 * p); // freezing crack
    crackle(8 + g * 4, 0.44, 0.26, 6000, 0.18 * p); // shards shattering
    tone({ from: 1245, dur: 0.5, type: "triangle", gain: 0.16 * p, delay: 0.44 });
    impact(0.44, 0.55 * p);
  },
  // LIGHTNING — static charge, electric discharge, short thunder.
  lightning: (p, g) => {
    crackle(8 + g * 4, 0, 0.2, 7000, 0.13 * p); // static charge
    tone({ from: 2400, to: 160, dur: 0.3, type: "sawtooth", gain: 0.18 * p, delay: 0.14 }); // discharge zap
    noise({ dur: 0.3, filterFrom: 8000, filterTo: 1100, type: "highpass", gain: 0.36 * p, delay: 0.14 }); // crack
    crackle(6 + g * 3, 0.16, 0.2, 6500, 0.15 * p); // arc sputter
    noise({ dur: 0.55, filterFrom: 480, filterTo: 90, gain: 0.5 * p, delay: 0.4 }); // thunder roll
    impact(0.42, 0.8 * p);
    if (g >= 2) tone({ from: 3200, to: 220, dur: 0.24, type: "square", gain: 0.08 * p, delay: 0.3 });
  },
  // FOREST — vine whip snap, leaves rustling, organic thump.
  forest: (p, g) => {
    noise({ dur: 0.34, filterFrom: 700, filterTo: 3800, type: "bandpass", gain: 0.3 * p, q: 2.2 }); // vine whip
    noise({ dur: 0.08, filterFrom: 3000, type: "highpass", gain: 0.26 * p, delay: 0.3 }); // snap
    noise({ dur: 0.5, filterFrom: 2400, filterTo: 900, type: "bandpass", gain: 0.16 * p, delay: 0.08, q: 0.9 }); // leaves
    [392, 494, 587].slice(0, 1 + g).forEach((f, i) =>
      tone({ from: f, dur: 0.38, type: "triangle", gain: 0.2 * p, delay: 0.1 + i * 0.08 })
    ); // wooden notes
    blips(3 + g, 0.42, 540, 0.1 * p, false); // sap droplets
    impact(0.42, 0.55 * p);
    if (g >= 2) crackle(5, 0.44, 0.24, 1300, 0.14 * p); // thorns tearing
  },
  // LIGHT — bright bell/choir rising, shimmering beam, radiant ring.
  light: (p, g) => {
    [880, 1109, 1319, 1760].slice(0, 2 + g).forEach((f, i) =>
      tone({ from: f, dur: 0.75, type: "sine", gain: 0.19 * p, delay: i * 0.07 })
    ); // bells
    [1760, 2217, 2637].forEach((f) =>
      tone({ from: f, dur: 0.6, type: "sine", gain: 0.06 * p, delay: 0.12 })
    ); // choir shimmer
    noise({ dur: 0.5, filterFrom: 4200, filterTo: 6800, type: "bandpass", gain: 0.1 * p, delay: 0.06, q: 2.4 }); // beam
    tone({ from: 1568, dur: 0.85, type: "sine", gain: 0.2 * p, delay: 0.44 }); // radiant ring
    tone({ from: 784, dur: 0.7, type: "triangle", gain: 0.16 * p, delay: 0.44 });
    impact(0.44, 0.45 * p);
    if (g >= 3) tone({ from: 2093, dur: 1, type: "sine", gain: 0.16 * p, delay: 0.52 });
  },
  // DARKNESS — dissonant low drone swelling, shadow rush, grim impact.
  darkness: (p, g) => {
    tone({ from: 110, to: 104, dur: 0.85, type: "sawtooth", gain: 0.15 * p }); // dissonant pair
    tone({ from: 117, to: 110, dur: 0.85, type: "sawtooth", gain: 0.15 * p });
    tone({ from: 55, dur: 0.9, type: "sine", gain: 0.42 * p }); // sub dread
    noise({ dur: 0.62, filterFrom: 900, filterTo: 140, gain: 0.3 * p, delay: 0.08 }); // shadow rush
    tone({ from: 466, to: 233, dur: 0.5, type: "triangle", gain: 0.1 * p, delay: 0.16 }); // falling wail
    impact(0.44, 0.9 * p);
    noise({ dur: 0.5, filterFrom: 500, filterTo: 110, gain: 0.34 * p, delay: 0.44 }); // grim tail
    if (g >= 2) tone({ from: 82, to: 41, dur: 0.8, type: "sine", gain: 0.55 * p, delay: 0.44 });
  },
};

/** Grade I lean → II fuller → III+ sub layer. Power stays contained. */
export function playElementSound(element: NexianElement, grade = 1): void {
  if (isSoundMuted()) return;
  try {
    unlockAudio();
    const g = Math.min(4, Math.max(1, Math.round(grade) || 1));
    const power = 0.82 + g * 0.14; // I:0.96  II:1.10  III:1.24  IV:1.38
    ELEMENT_SOUNDS[element]?.(power, g);
  } catch {
    /* silent */
  }
}

/**
 * Card hover (Fase 1.2, Humberto 23/12): a subtle paper leafing as
 * the cursor passes over a hand card. Throttled so sweeping the
 * whole hand is one soft riffle, not a burst of repeats. Respects
 * the effects mute; touch never calls it.
 */
let lastCardHoverAt = 0;
export function playCardHoverSound(now = Date.now()): boolean {
  if (isSoundMuted()) return false;
  if (now - lastCardHoverAt < 160) return false;
  lastCardHoverAt = now;
  try {
    unlockAudio();
    // Two short paper strokes: filtered noise sweeping up then down.
    noise({ dur: 0.09, filterFrom: 1400, filterTo: 3400, type: "bandpass", gain: 0.055, q: 1.1 });
    noise({ dur: 0.07, filterFrom: 3000, filterTo: 1600, type: "bandpass", gain: 0.04, delay: 0.045, q: 1.1 });
    return true;
  } catch {
    return false;
  }
}

export type CardUseSoundType = "weapon" | "shield" | "armor";

/**
 * Metal materialization (Fase 1.2): using a card sounds like forged
 * metal condensing and seating into its slot — scrape and shimmer
 * while it flies, inharmonic metal partials when it lands (~0.72s,
 * matching the flight). Weapon rings bright, shield clangs deep,
 * armor plates clank mid; a corrupted version turns the partials
 * dissonant and dark over a low sub.
 */
export function playCardUseSound(
  cardType: CardUseSoundType = "armor",
  corrupted = false
): void {
  if (isSoundMuted()) return;
  try {
    unlockAudio();
    // Flight: condensation shimmer + metal scrape.
    [1175, 1568, 2093].forEach((f, i) =>
      tone({ from: f, dur: 0.42, type: "triangle", gain: 0.12, delay: 0.08 + i * 0.09 })
    );
    noise({ dur: 0.5, filterFrom: 900, filterTo: 3800, type: "bandpass", gain: 0.11, q: 2.6 });
    noise({ dur: 0.34, filterFrom: 5200, filterTo: 2400, type: "bandpass", gain: 0.07, delay: 0.3, q: 3.2 });
    // Landing in the slot: metal partials by type.
    const partials =
      cardType === "weapon"
        ? [1568, 2349, 3136, 4186]
        : cardType === "shield"
          ? [392, 587, 933, 1245]
          : [659, 988, 1479, 1976];
    partials.forEach((f, i) =>
      tone({
        from: corrupted ? f * 0.94 : f,
        dur: 0.55 - i * 0.07,
        type: "triangle",
        gain: 0.16 - i * 0.025,
        delay: 0.72,
      })
    );
    noise({ dur: 0.16, filterFrom: 3600, filterTo: 900, type: "bandpass", gain: 0.2, delay: 0.72, q: 1.8 });
    tone({
      from: cardType === "shield" ? 164 : 220,
      to: 82,
      dur: 0.36,
      type: "sine",
      gain: 0.42,
      delay: 0.72,
    });
    if (corrupted) {
      // Dissonant pair + dread sub: the pact sounds wrong on purpose.
      tone({ from: 466, dur: 0.8, type: "sawtooth", gain: 0.07, delay: 0.72 });
      tone({ from: 494, dur: 0.8, type: "sawtooth", gain: 0.07, delay: 0.72 });
      tone({ from: 55, dur: 0.9, type: "sine", gain: 0.4, delay: 0.72 });
    }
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
      case "metalClick":
        // Metal tangendo: parciais inarmônicos curtos de lâmina.
        [1244, 1866, 2489, 3312].forEach((f, i) =>
          tone({ from: f, dur: 0.28 - i * 0.04, type: "sine", gain: 0.09 - i * 0.015 })
        );
        noise({ dur: 0.05, filterFrom: 5200, type: "highpass", gain: 0.06 });
        break;
      case "star":
        // Estrela acende: sino dourado subindo.
        [1319, 1760, 2637].forEach((f, i) =>
          tone({ from: f, dur: 0.7, type: "sine", gain: 0.16, delay: i * 0.09 })
        );
        break;
      case "levelUp":
        [523, 659, 784, 1047, 1319].forEach((f, i) =>
          tone({ from: f, dur: 0.9, type: "triangle", gain: 0.26, delay: i * 0.12 })
        );
        tone({ from: 262, dur: 1.4, type: "sine", gain: 0.4, delay: 0.48 });
        crackle(8, 0.5, 0.7, 3200, 0.08);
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
        intensifyMusic();
        // Epic moment in three beats (~2.4s, following the field):
        // aura rising in a spiral, a held tension, then the burst —
        // deep impact, bells and choir as the new stage lands.
        tone({ from: 65, to: 130, dur: 1.25, type: "sine", gain: 0.55 }); // sub swell
        [196, 262, 330, 392, 494, 587].forEach((f, i) =>
          tone({ from: f, dur: 0.9, type: "triangle", gain: 0.22, delay: i * 0.16 })
        ); // rising choir steps
        noise({ dur: 1.2, filterFrom: 500, filterTo: 4200, type: "bandpass", gain: 0.14, q: 2.2 }); // spiral rush
        crackle(14, 0.15, 0.95, 3600, 0.1); // energy motes gathering
        tone({ from: 1175, to: 1568, dur: 0.5, type: "sine", gain: 0.12, delay: 0.95 }); // tension held
        impact(1.28, 1.25); // the burst
        noise({ dur: 0.7, filterFrom: 5200, filterTo: 700, type: "bandpass", gain: 0.26, delay: 1.28, q: 1.6 }); // shockwave
        [523, 659, 784, 1047].forEach((f, i) =>
          tone({ from: f, dur: 1.05, type: "sine", gain: 0.24, delay: 1.3 + i * 0.09 })
        ); // bells landing
        [1319, 1568, 2093].forEach((f) =>
          tone({ from: f, dur: 0.9, type: "sine", gain: 0.09, delay: 1.42 })
        ); // choir shimmer over embers
        tone({ from: 98, dur: 1.1, type: "sine", gain: 0.4, delay: 1.3 }); // grounded sub
        crackle(10, 1.45, 0.7, 2800, 0.08); // falling embers
        break;
      case "victory":
        // Fanfarra marcante: subida, acorde final e sinos.
        [392, 523, 659, 784, 1047].forEach((f, i) =>
          tone({ from: f, dur: 0.9, type: "triangle", gain: 0.34, delay: i * 0.15 })
        );
        [523, 659, 784, 1047].forEach((f) =>
          tone({ from: f, dur: 1.6, type: "sawtooth", gain: 0.05, delay: 0.75 })
        );
        [1319, 1568, 2093].forEach((f, i) =>
          tone({ from: f, dur: 1.1, type: "sine", gain: 0.14, delay: 0.8 + i * 0.12 })
        );
        impact(0.75, 0.9);
        tone({ from: 131, dur: 1.8, type: "sine", gain: 0.45, delay: 0.75 });
        break;
      case "defeat":
        // Queda marcante: descida, sino grave e sub apagando.
        [392, 330, 262, 196].forEach((f, i) =>
          tone({ from: f, dur: 1.0, type: "triangle", gain: 0.3, delay: i * 0.22 })
        );
        tone({ from: 98, dur: 2.2, type: "sine", gain: 0.32, delay: 0.88 });
        tone({ from: 147, dur: 2.2, type: "sine", gain: 0.12, delay: 0.88 });
        tone({ from: 82, to: 41, dur: 2.0, type: "sine", gain: 0.5, delay: 0.88 });
        noise({ dur: 1.4, filterFrom: 900, filterTo: 200, type: "lowpass", gain: 0.12, delay: 0.88 });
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
      case "critical":
        // Golden rupture: bright metallic ping over a heavier impact.
        [1568, 2093, 2637].forEach((f) =>
          tone({ from: f, dur: 0.62, type: "triangle", gain: 0.18, delay: 0.36 })
        );
        noise({ dur: 0.2, filterFrom: 5200, filterTo: 1400, type: "bandpass", gain: 0.28, delay: 0.34, q: 2 });
        impact(0.38, 1.35);
        tone({ from: 784, to: 392, dur: 0.5, type: "sine", gain: 0.28, delay: 0.4 });
        break;
      case "shield":
        // Absorption: dull metal/energy thud, no flesh impact.
        [392, 587, 880].forEach((f) =>
          tone({ from: f, dur: 0.42, type: "triangle", gain: 0.14, delay: 0.34 })
        );
        noise({ dur: 0.26, filterFrom: 1100, filterTo: 260, gain: 0.34, delay: 0.34 });
        tone({ from: 180, to: 82, dur: 0.36, type: "sine", gain: 0.55, delay: 0.34 });
        break;
      case "defensive":
        // Guard rising: low stone/metal swell into a firm seal.
        tone({ from: 98, to: 196, dur: 0.55, type: "triangle", gain: 0.32 });
        noise({ dur: 0.5, filterFrom: 260, filterTo: 900, gain: 0.22 });
        [523, 784].forEach((f) =>
          tone({ from: f, dur: 0.5, type: "sine", gain: 0.16, delay: 0.36 })
        );
        break;
      case "construction":
        // Weapon condensing: particles gather, edge rings, then strikes.
        crackle(9, 0, 0.34, 4200, 0.12);
        [880, 1175, 1568].forEach((f, i) =>
          tone({ from: f, dur: 0.45, type: "triangle", gain: 0.16, delay: i * 0.1 })
        );
        noise({ dur: 0.28, filterFrom: 3600, filterTo: 900, type: "bandpass", gain: 0.24, delay: 0.34, q: 2.2 });
        impact(0.46, 0.95);
        break;
      case "forgeFuse":
        // Relic charging in the forge: hammer taps on metal, rising
        // shimmer gathering into the main circle (Humberto, 27/12).
        [0, 0.28, 0.56, 0.84].forEach((delay, i) => {
          tone({ from: 620 + i * 90, dur: 0.4, type: "square", gain: 0.06, delay });
          tone({ from: 1240 + i * 180, dur: 0.3, type: "triangle", gain: 0.08, delay });
        });
        noise({ dur: 1.15, filterFrom: 700, filterTo: 3800, type: "bandpass", gain: 0.13, q: 2.2 });
        crackle(12, 0.1, 1.0, 3400, 0.09);
        tone({ from: 98, to: 196, dur: 1.15, type: "sine", gain: 0.34 });
        break;
      case "forgeSuccess":
        // The glow bursts bigger: bright bells over a deep seal.
        impact(0, 1.1);
        [784, 988, 1175, 1568].forEach((f, i) =>
          tone({ from: f, dur: 0.9, type: "sine", gain: 0.22, delay: i * 0.09 })
        );
        noise({ dur: 0.55, filterFrom: 4600, filterTo: 900, type: "bandpass", gain: 0.2, q: 1.8 });
        tone({ from: 131, dur: 1.0, type: "sine", gain: 0.42, delay: 0.05 });
        crackle(10, 0.1, 0.6, 3000, 0.08);
        break;
      case "forgeFail":
        // The glow dies: metal cracks, pitch falls, ember hiss.
        noise({ dur: 0.3, filterFrom: 3200, filterTo: 500, type: "bandpass", gain: 0.26, q: 1.6 });
        [466, 370, 294].forEach((f, i) =>
          tone({ from: f, to: f * 0.82, dur: 0.55, type: "triangle", gain: 0.2, delay: 0.08 + i * 0.16 })
        );
        tone({ from: 110, to: 55, dur: 0.9, type: "sine", gain: 0.42, delay: 0.1 });
        crackle(6, 0.3, 0.5, 1800, 0.06);
        break;
      case "pass":
        tone({ from: 440, to: 330, dur: 0.16, type: "triangle", gain: 0.12 });
        break;
    }
  } catch {
    /* silent */
  }
}



/**
 * Discreet proc sounds for the 15 biological/elemental effects
 * (25/12), delayed to land with the field animation (~0.45s, when
 * the strike connects). Same mute/volume rules as every battle
 * sound; failure is silent.
 */
export function playEffectSound(kind: EffectAnimationKind): void {
  if (isSoundMuted()) return;
  try {
    unlockAudio();
    const d = 0.45;
    switch (kind) {
      case "impeto":
        tone({ from: 196, to: 392, dur: 0.4, type: "triangle", gain: 0.2, delay: d });
        noise({ dur: 0.35, filterFrom: 500, filterTo: 1800, type: "bandpass", gain: 0.1, delay: d, q: 1.4 });
        break;
      case "dreno":
      case "drenoSinergia":
        tone({ from: 880, to: 330, dur: 0.45, type: "sine", gain: 0.16, delay: d });
        tone({ from: 1320, to: 494, dur: 0.4, type: "triangle", gain: 0.08, delay: d + 0.05 });
        break;
      case "veneno":
        tone({ from: 311, to: 233, dur: 0.5, type: "sine", gain: 0.14, delay: d });
        noise({ dur: 0.4, filterFrom: 900, filterTo: 300, gain: 0.08, delay: d });
        break;
      case "instinto":
        noise({ dur: 0.22, filterFrom: 700, filterTo: 3400, type: "bandpass", gain: 0.22, delay: 0.3, q: 2.4 });
        noise({ dur: 0.18, filterFrom: 2600, filterTo: 900, type: "bandpass", gain: 0.16, delay: 0.48, q: 2 });
        break;
      case "cura":
      case "seivaViva":
        [659, 880].forEach((fr, i) =>
          tone({ from: fr, dur: 0.45, type: "sine", gain: 0.14, delay: d + i * 0.1 })
        );
        break;
      case "ilusao":
        [1568, 1175, 1568].forEach((fr, i) =>
          tone({ from: fr, dur: 0.3, type: "triangle", gain: 0.1, delay: 0.3 + i * 0.09 })
        );
        break;
      case "queimadura":
        noise({ dur: 0.55, filterFrom: 1600, filterTo: 500, gain: 0.13, delay: d });
        crackle(6, d, 0.45, 2400, 0.07);
        break;
      case "lentidao":
        tone({ from: 1175, to: 587, dur: 0.5, type: "triangle", gain: 0.12, delay: d });
        noise({ dur: 0.4, filterFrom: 4200, filterTo: 1600, type: "bandpass", gain: 0.08, delay: d, q: 3 });
        break;
      case "eletrocutado":
        crackle(12, d, 0.55, 5200, 0.14);
        tone({ from: 140, to: 90, dur: 0.4, type: "square", gain: 0.07, delay: d });
        break;
      case "purificacao":
        noise({ dur: 0.6, filterFrom: 700, filterTo: 2600, type: "bandpass", gain: 0.14, delay: d, q: 1.2 });
        [784, 1047].forEach((fr, i) =>
          tone({ from: fr, dur: 0.45, type: "sine", gain: 0.13, delay: d + 0.08 + i * 0.1 })
        );
        break;
      case "luzVeloz":
        tone({ from: 1047, to: 2093, dur: 0.35, type: "triangle", gain: 0.12, delay: d });
        break;
      case "ventoOlhos":
        noise({ dur: 0.55, filterFrom: 500, filterTo: 2400, type: "bandpass", gain: 0.15, delay: d, q: 2.2 });
        break;
      case "peleTerra":
        tone({ from: 98, to: 147, dur: 0.5, type: "triangle", gain: 0.24, delay: d });
        noise({ dur: 0.35, filterFrom: 500, filterTo: 180, gain: 0.14, delay: d });
        break;
      case "desgaste":
        // Metal pressure: short crack over a low clang.
        crackle(7, d, 0.32, 2600, 0.1);
        tone({ from: 220, to: 147, dur: 0.42, type: "triangle", gain: 0.2, delay: d });
        break;
      case "interrupcao":
        // Momentum cut: fast sweep down, field ring breaks.
        noise({ dur: 0.34, filterFrom: 3400, filterTo: 700, type: "bandpass", gain: 0.18, delay: d, q: 2.2 });
        tone({ from: 784, to: 392, dur: 0.34, type: "sine", gain: 0.12, delay: d });
        break;
    }
  } catch {
    /* silent */
  }
}

/**
 * Music (Humberto, 23/12, Fase 0): two synthesized WebAudio themes,
 * no audio files — a calm medieval theme for menus/dashboard/
 * collection and a tenser one for battles. Short crossfade between
 * them, volume contained below the effects, its own remembered mute
 * separate from the effects mute, and it only starts after the
 * first user interaction (browser policy). Failure never blocks.
 */
export type MusicTheme = "calm" | "story" | "tension" | "battle";

const MUSIC_MUTE_KEY = "nexus-battle-music-muted";
const MUSIC_LEVEL: Record<MusicTheme, number> = {
  calm: 0.5,
  story: 0.46,
  tension: 0.5,
  battle: 0.72,
};

let musicGain: GainNode | null = null;
let desiredTheme: MusicTheme = "calm";
let playingTheme: MusicTheme | null = null;
let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicStep = 0;
let nextStepAt = 0;
let fadeTimer: ReturnType<typeof setTimeout> | null = null;

export function isMusicMuted(): boolean {
  try {
    return window.localStorage.getItem(MUSIC_MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function currentMusicTheme(): MusicTheme | null {
  return playingTheme;
}

export function setMusicMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUSIC_MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* storage unavailable */
  }
  if (muted) stopMusic(true);
  else setMusicTheme(desiredTheme);
}

function ensureMusicBus(): boolean {
  if (!ctx || !master) return false;
  if (!musicGain) {
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(master);
  }
  return true;
}

function rampMusic(to: number, seconds: number) {
  if (!ctx || !musicGain) return;
  const t = ctx.currentTime;
  musicGain.gain.setValueAtTime(musicGain.gain.value, t);
  musicGain.gain.linearRampToValueAtTime(to, t + seconds);
}

/** Ask for a theme; starts only once audio is unlocked by a gesture. */
export function setMusicTheme(theme: MusicTheme): void {
  desiredTheme = theme;
  if (isMusicMuted() || !audioUnlocked) return;
  try {
    unlockAudio();
    if (!ensureMusicBus() || !ctx) return;
    if (playingTheme === theme && musicTimer) return;
    if (playingTheme && playingTheme !== theme) {
      // Crossfade: dip the old theme out, swap pattern, rise back.
      rampMusic(0, 0.45);
      if (fadeTimer) clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => beginTheme(theme), 460);
      playingTheme = theme;
      return;
    }
    beginTheme(theme);
  } catch {
    /* silent */
  }
}

/** Start whatever theme is currently desired (first interaction). */
export function startMusic(): void {
  setMusicTheme(desiredTheme);
}

export function stopMusic(fade = false): void {
  if (fadeTimer) clearTimeout(fadeTimer);
  fadeTimer = null;
  if (fade && ctx && musicGain) rampMusic(0, 0.35);
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
  playingTheme = null;
}

/** Evolution moment: battle theme swells briefly, then settles. */
export function intensifyMusic(): void {
  if (playingTheme !== "battle" || !ctx || !musicGain) return;
  try {
    rampMusic(MUSIC_LEVEL.battle * 1.45, 0.5);
    setTimeout(() => {
      if (playingTheme === "battle") rampMusic(MUSIC_LEVEL.battle, 1.2);
    }, 2400);
  } catch {
    /* silent */
  }
}

function beginTheme(theme: MusicTheme) {
  if (!ctx || !ensureMusicBus()) return;
  playingTheme = theme;
  musicStep = 0;
  nextStepAt = ctx.currentTime + 0.06;
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = setInterval(scheduleMusic, 90);
  scheduleMusic();
  rampMusic(MUSIC_LEVEL[theme], 0.8);
}

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface MusicNoteOpts {
  midi: number;
  at: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  filterFreq?: number;
}

function musicNote({ midi, at, dur, type = "triangle", gain = 0.16, attack = 0.01, filterFreq }: MusicNoteOpts) {
  if (!ctx || !musicGain) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(midiHz(midi), at);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + attack);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  if (filterFreq) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(filterFreq, at);
    osc.connect(f).connect(g).connect(musicGain);
  } else {
    osc.connect(g).connect(musicGain);
  }
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

function musicDrum(at: number, gain = 0.5) {
  if (!ctx || !musicGain) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(118, at);
  osc.frequency.exponentialRampToValueAtTime(44, at + 0.24);
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + 0.28);
  osc.connect(g).connect(musicGain);
  osc.start(at);
  osc.stop(at + 0.32);
}

function musicHat(at: number) {
  if (!ctx || !musicGain || !noiseBuffer) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = "highpass";
  f.frequency.setValueAtTime(6500, at);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.035, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
  src.connect(f).connect(g).connect(musicGain);
  src.start(at, Math.random() * 0.5);
  src.stop(at + 0.1);
}

// Calm: Dm – B♭ – F – Am, plucked lute-like arpeggio at 72bpm.
const CALM_CHORDS = [
  [50, 53, 57, 62],
  [46, 50, 53, 58],
  [53, 57, 60, 65],
  [45, 52, 57, 60],
];
const CALM_PATTERN = [0, 1, 2, 3, 2, 1, 2, 3];

// Story: Am – F – C – E harp + flute at 66bpm (map/prologue).
const STORY_CHORDS = [
  [57, 60, 64, 69],
  [53, 57, 60, 65],
  [48, 52, 55, 60],
  [52, 56, 59, 64],
];
const STORY_MELODY = [76, 72, 77, 76, 79, 76, 71, 76];

// Tension: low pulse in D/D/Eb/D before the boss and in dialogue.
const TENSION_ROOTS = [38, 38, 39, 38];

// Battle: D minor ostinato over war drums at 152bpm, brass stabs.
const BATTLE_ROOTS = [38, 38, 34, 33]; // D D B♭ A (low)
const BATTLE_RIFF = [62, 62, 65, 62, 69, 65, 62, 60];

function scheduleMusic() {
  if (!ctx || !playingTheme) return;
  try {
    const stepDur =
      playingTheme === "calm"
        ? 60 / 72 / 2
        : playingTheme === "story"
          ? 60 / 66 / 2
          : playingTheme === "tension"
            ? 60 / 84 / 2
            : 60 / 152 / 2;
    while (nextStepAt < ctx.currentTime + 0.28) {
      const step = musicStep % 32;
      const bar = Math.floor(step / 8);
      const inBar = step % 8;
      const at = nextStepAt;
      if (playingTheme === "story") {
        // História: harpa lenta Am–F–C–E com melodia de flauta.
        const chord = STORY_CHORDS[bar];
        const note = chord[CALM_PATTERN[inBar]];
        musicNote({ midi: note + 12, at, dur: 1.4, type: "sine", gain: 0.09 }); // harpa
        musicNote({ midi: note, at, dur: 1.2, gain: 0.11 });
        if (inBar === 0 || inBar === 4)
          musicNote({ midi: STORY_MELODY[bar * 2 + (inBar === 4 ? 1 : 0)], at, dur: 1.8, type: "sine", gain: 0.13, attack: 0.12 }); // flauta
        if (inBar === 0) {
          musicNote({ midi: chord[0] - 12, at, dur: 3.6, type: "sine", gain: 0.15, attack: 0.1 });
          chord.forEach((m) =>
            musicNote({ midi: m, at, dur: 3.8, type: "triangle", gain: 0.024, attack: 1.1 })
          );
        }
      } else if (playingTheme === "tension") {
        // Pré-chefe/diálogo: pulso grave, segunda menor e coração.
        const root = TENSION_ROOTS[bar];
        if (inBar % 2 === 0)
          musicNote({ midi: root, at, dur: 0.5, type: "sine", gain: 0.3, attack: 0.02 });
        if (inBar === 6)
          musicNote({ midi: root + 1, at, dur: 0.7, type: "sawtooth", gain: 0.035, filterFreq: 600 });
        if (inBar === 0) {
          musicDrum(at, 0.5);
          musicNote({ midi: root + 24, at, dur: 3.4, type: "triangle", gain: 0.03, attack: 1.4 });
          musicNote({ midi: root + 25, at, dur: 3.4, type: "triangle", gain: 0.022, attack: 1.4 });
        }
        if (inBar === 3) musicDrum(at, 0.28);
      } else if (playingTheme === "calm") {
        const chord = CALM_CHORDS[bar];
        const note = chord[CALM_PATTERN[inBar]];
        musicNote({ midi: note, at, dur: 1.1, gain: 0.15 }); // pluck
        musicNote({ midi: note + 12, at, dur: 0.5, type: "sine", gain: 0.035 }); // harmonic
        if (inBar === 0) {
          musicNote({ midi: chord[0] - 12, at, dur: 3.2, type: "sine", gain: 0.16, attack: 0.08 }); // bass
          chord.forEach((m) =>
            musicNote({ midi: m, at, dur: 3.4, type: "triangle", gain: 0.028, attack: 0.9 }) // pad
          );
        }
      } else {
        const root = BATTLE_ROOTS[bar];
        const riff = BATTLE_RIFF[inBar] + (bar === 3 ? -1 : 0);
        musicNote({ midi: riff, at, dur: 0.22, type: "sawtooth", gain: 0.055, filterFreq: 1100 }); // tense strings
        musicNote({ midi: riff - 12, at, dur: 0.22, type: "sawtooth", gain: 0.04, filterFreq: 700 });
        if (inBar === 0) musicNote({ midi: root, at, dur: 1.6, type: "triangle", gain: 0.2, attack: 0.03 });
        if (inBar === 0 || inBar === 4) musicDrum(at, 0.62);
        if (inBar === 3 || inBar === 6) musicDrum(at, 0.4);
        if (inBar === 7) musicDrum(at, 0.3);
        if (inBar % 2 === 1) musicHat(at);
        if (inBar === 0 || inBar === 5)
          // Metal ardente: stab de trompa sobre o ostinato.
          [0, 7, 12].forEach((iv) =>
            musicNote({ midi: root + 24 + iv, at, dur: 0.34, type: "sawtooth", gain: 0.045, filterFreq: 1600 })
          );
      }
      musicStep++;
      nextStepAt += stepDur;
    }
  } catch {
    /* silent */
  }
}
