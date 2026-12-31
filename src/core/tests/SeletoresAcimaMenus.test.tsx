import { readFileSync } from "fs";
import { join } from "path";

/**
 * Seletores acima dos menus laterais (Humberto, 30/12): o
 * centro tem z1 e os menus laterais z6, então o fixed do
 * seletor da forja (cards, receitas, relíquias) nascia atrás
 * dos menus. Com seletor/popup aberto o centro sobe via
 * :has() para --z-selector-panel.
 */

const read = (path: string) =>
  readFileSync(join(process.cwd(), path), "utf8");

describe("seletores acima dos menus laterais", () => {
  test("tokens de z do seletor/popup existem no root", () => {
    const tokens = read("src/styles/design-tokens.css");
    expect(tokens).toContain("--z-selector-backdrop: 60");
    expect(tokens).toContain("--z-selector-panel: 61");
    expect(tokens).toContain("--z-popup: 70");
  });

  test("centro sobe via :has() com seletor ou popup aberto", () => {
    for (const file of [
      "src/pages/Dashboard/components/DuoScreens/DuoScreens.module.css",
      "src/pages/Dashboard/Dashboard.module.css",
    ]) {
      const css = read(file);
      expect(css).toContain(":has(");
      expect(css).toContain("[data-card-showcase]");
      expect(css).toContain("[data-deck-top-strip]");
      expect(css).toContain('[role="alertdialog"]');
      expect(css).toContain("z-index: var(--z-selector-panel)");
    }
  });

  test("mostrador e popups usam os tokens de z", () => {
    expect(read("src/ui/CardShowcase.module.css")).toContain(
      "z-index: var(--z-selector-panel)",
    );
    expect(read("src/ui/DecisionPopup.module.css")).toContain(
      "z-index:var(--z-popup)",
    );
    expect(read("src/ui/DismantleConfirm.module.css")).toContain(
      "z-index:var(--z-selector-backdrop)",
    );
  });
});
