/**
 * Altura em cena (Humberto, 31/12): Aren, Ignis, Mira, Amber,
 * Kael e Storm têm a mesma altura visual; Edran é um pouco
 * maior e Tharok é o maior deles. Vale em toda cena do início
 * — introdução, missão 1, tutorial e encerramento inclusive.
 */
export type StoryCharacterSize = "base" | "tall" | "biggest";

export function storyCharacterSize(name: string): StoryCharacterSize {
  if (name === "Tharok") return "biggest";
  if (name === "Edran Veyl") return "tall";
  return "base";
}
