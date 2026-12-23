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
});
