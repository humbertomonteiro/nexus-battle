import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyCharacterSize } from "../../ui/storyCharacterSize";

/**
 * Altura dos personagens da história (Humberto, 31/12): Aren,
 * Ignis, Mira, Amber, Kael e Storm têm a mesma altura visual em
 * cena; Edran é um pouco maior e Tharok é o maior deles. Vale
 * para introdução, missão 1, tutorial e encerramento.
 */
describe("altura dos personagens da história", () => {
  it("grupo base tem a mesma altura", () => {
    for (const name of ["Aren Voss", "Ignis", "Mira Sonem", "Amber", "Kael Adller", "Storm"]) {
      expect(storyCharacterSize(name)).toBe("base");
    }
  });

  it("Edran um pouco maior, Tharok o maior", () => {
    expect(storyCharacterSize("Edran Veyl")).toBe("tall");
    expect(storyCharacterSize("Tharok")).toBe("biggest");
  });

  it("escala vive no root e a arte não encolhe pela coluna", () => {
    const root = process.cwd();
    const tokens = readFileSync(join(root, "src/styles/design-tokens.css"), "utf8");
    const figure = readFileSync(
      join(root, "src/ui/StoryCharacterFigure.module.css"),
      "utf8",
    );
    const speech = readFileSync(join(root, "src/ui/StorySpeech.module.css"), "utf8");
    expect(tokens).toContain("--story-character-height-base: 86%;");
    expect(tokens).toContain("--story-character-height-tall: 93%;");
    expect(tokens).toContain("--story-character-height-biggest: 100%;");
    // Margem transparente de Aren/Ignis compensada.
    expect(tokens).toContain("--story-art-trim-aren:");
    expect(tokens).toContain("--story-art-trim-ignis:");
    // Arte com altura própria, sem teto da largura da coluna.
    expect(figure).toContain("var(--story-character-height)");
    expect(figure).toContain("max-width: none");
    // Elenco cheio encolhe junto, na mesma proporção.
    expect(speech).toContain('[data-count="6"]');
    expect(speech).toContain("--story-cast-scale-6");
  });
});
