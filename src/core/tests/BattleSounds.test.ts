import {
  playBattleSound,
  playElementSound,
  isSoundMuted,
  setSoundMuted,
  unlockAudio,
} from "../../ui/battleSounds";

// Synthesized WebAudio effects (23/12): mute persists and nothing
// throws where AudioContext is unavailable (jsdom, old browsers).
describe("efeitos sonoros sintetizados", () => {
  test("mudo lembrado no localStorage", () => {
    setSoundMuted(true);
    expect(isSoundMuted()).toBe(true);
    setSoundMuted(false);
    expect(isSoundMuted()).toBe(false);
  });

  test("tocar sem AudioContext não quebra a batalha", () => {
    expect(() => {
      unlockAudio();
      playBattleSound("physical");
      playBattleSound("card");
      playBattleSound("evolution");
      playBattleSound("victory");
      playElementSound("fire");
      playElementSound("lightning");
    }).not.toThrow();
  });

  // Each of the 9 elements has its own layered voice (cast/travel/
  // impact) and higher grades sound fuller (Humberto, 23/12).
  test("cada elemento soa em camadas e grau maior encorpa", async () => {
    let nodes = 0;
    const param = () => ({
      value: 0,
      setValueAtTime: () => undefined,
      linearRampToValueAtTime: () => undefined,
      exponentialRampToValueAtTime: () => undefined,
    });
    const node = () => ({
      connect: (dest: unknown) => dest,
      start: () => undefined,
      stop: () => undefined,
      gain: param(),
      frequency: param(),
      Q: param(),
      threshold: param(),
      knee: param(),
      ratio: param(),
      attack: param(),
      release: param(),
      type: "",
      buffer: null,
      loop: false,
    });
    class FakeAudioContext {
      currentTime = 0;
      sampleRate = 8000;
      state = "running";
      destination = node();
      createGain = () => node();
      createDynamicsCompressor = () => node();
      createBiquadFilter = () => node();
      createOscillator = () => {
        nodes++;
        return node();
      };
      createBufferSource = () => {
        nodes++;
        return node();
      };
      createBuffer = (_ch: number, len: number) => ({
        getChannelData: () => new Float32Array(len),
      });
      resume = () => Promise.resolve();
    }
    const original = window.AudioContext;
    (window as unknown as { AudioContext: unknown }).AudioContext =
      FakeAudioContext;
    try {
      jest.resetModules();
      const sounds = await import("../../ui/battleSounds");
      sounds.setSoundMuted(false);
      sounds.unlockAudio();
      const elements = [
        "fire",
        "water",
        "earth",
        "wind",
        "ice",
        "lightning",
        "forest",
        "light",
        "darkness",
      ] as const;
      for (const element of elements) {
        nodes = 0;
        sounds.playElementSound(element, 1);
        const grade1 = nodes;
        expect(grade1).toBeGreaterThan(5); // layered, not a single beep
        nodes = 0;
        sounds.playElementSound(element, 4);
        expect(nodes).toBeGreaterThanOrEqual(grade1);
      }
      // Muted: nothing sounds.
      sounds.setSoundMuted(true);
      nodes = 0;
      sounds.playElementSound("fire", 4);
      expect(nodes).toBe(0);
      sounds.setSoundMuted(false);
    } finally {
      (window as unknown as { AudioContext: unknown }).AudioContext = original;
    }
  });

  // Music (Fase 0): calm theme in menus, tense in battle, crossfade
  // switch, own mute independent from effects.
  test("música troca de tema e mudo é independente dos efeitos", async () => {
    let nodes = 0;
    const param = () => ({
      value: 0,
      setValueAtTime: () => undefined,
      linearRampToValueAtTime: () => undefined,
      exponentialRampToValueAtTime: () => undefined,
    });
    const node = () => ({
      connect: (dest: unknown) => dest,
      start: () => undefined,
      stop: () => undefined,
      gain: param(),
      frequency: param(),
      Q: param(),
      threshold: param(),
      knee: param(),
      ratio: param(),
      attack: param(),
      release: param(),
      type: "",
      buffer: null,
      loop: false,
    });
    class FakeAudioContext {
      currentTime = 0;
      sampleRate = 8000;
      state = "running";
      destination = node();
      createGain = () => node();
      createDynamicsCompressor = () => node();
      createBiquadFilter = () => node();
      createOscillator = () => {
        nodes++;
        return node();
      };
      createBufferSource = () => {
        nodes++;
        return node();
      };
      createBuffer = (_ch: number, len: number) => ({
        getChannelData: () => new Float32Array(len),
      });
      resume = () => Promise.resolve();
    }
    const original = window.AudioContext;
    (window as unknown as { AudioContext: unknown }).AudioContext =
      FakeAudioContext;
    jest.useFakeTimers();
    try {
      jest.resetModules();
      const sounds = await import("../../ui/battleSounds");
      sounds.setMusicMuted(false);
      sounds.setSoundMuted(false);
      // Before any interaction the theme is only desired, not playing.
      sounds.setMusicTheme("calm");
      expect(sounds.currentMusicTheme()).toBeNull();
      sounds.unlockAudio();
      sounds.startMusic();
      expect(sounds.currentMusicTheme()).toBe("calm");
      expect(nodes).toBeGreaterThan(0); // plucked notes scheduled
      // Switch to battle: crossfade dip, then tense pattern.
      sounds.setMusicTheme("battle");
      expect(sounds.currentMusicTheme()).toBe("battle");
      jest.advanceTimersByTime(600);
      expect(sounds.currentMusicTheme()).toBe("battle");
      // Music mute stops music but effects still sound.
      sounds.setMusicMuted(true);
      expect(sounds.isMusicMuted()).toBe(true);
      expect(sounds.currentMusicTheme()).toBeNull();
      nodes = 0;
      sounds.playBattleSound("physical");
      expect(nodes).toBeGreaterThan(0);
      // Effects mute does not kill the music mute state.
      sounds.setSoundMuted(true);
      sounds.setMusicMuted(false);
      expect(sounds.currentMusicTheme()).toBe("battle");
      sounds.stopMusic();
      sounds.setSoundMuted(false);
    } finally {
      jest.useRealTimers();
      (window as unknown as { AudioContext: unknown }).AudioContext = original;
    }
  });
});
