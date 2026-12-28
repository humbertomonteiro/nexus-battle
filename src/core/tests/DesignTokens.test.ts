import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

function cssFiles(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return cssFiles(path);
    return entry.name.endsWith(".css") ? [path] : [];
  });
}

describe("padrões de design no root", () => {
  const tokens = read("src/styles/design-tokens.css");
  const index = read("src/index.css");

  test("um root só guarda cor, raio, fonte, botão, box, chip e identidade", () => {
    for (const name of [
      "--radius-sm",
      "--radius-md",
      "--radius-lg",
      "--radius-pill",
      "--button-primary-bg",
      "--button-secondary-bg",
      "--button-danger-bg",
      "--button-disabled-bg",
      "--box-bg",
      "--popup-bg",
      "--chip-bg",
      "--font-display",
      "--font-title",
      "--font-body",
      "--shadow-panel",
      "--rarity-common",
      "--rarity-rare",
      "--rarity-legendary",
      "--rarity-legacy",
      "--rarity-biological",
      "--element-fire",
      "--element-darkness",
      "--people-drakony",
      "--people-etheren",
      "--grade-badge-size-md",
      "--grade-badge-bg",
      "--grade-badge-4-bg",
      "--nav-rail-width",
      "--nav-item-active-bg",
      "--header-bg",
    ]) {
      expect(tokens).toContain(`${name}:`);
    }
    expect(index).toContain('@import "./styles/design-tokens.css";');
    expect(index).not.toContain(":root {");
  });

  test("raio e fonte recorrentes não voltam soltos pelas telas", () => {
    const organicRadius = new Set([
      "50% 50% 46% 46%",
      "48% 48% 52% 52% / 42% 42% 58% 58%",
      "45% 55% 60% 40%",
      "80% 4px 80% 4px",
      "50% 50% 50% 50% / 68% 68% 34% 34%",
      "46% 54% 52% 48%",
      "50px 10px 10px 50px",
    ]);

    for (const file of cssFiles("src")) {
      if (file.endsWith("design-tokens.css")) continue;
      const css = read(file);
      for (const match of css.matchAll(/border-radius\s*:\s*([^;{}]+)/g)) {
        const value = match[1].trim();
        expect(
          value.includes("var(--") || organicRadius.has(value),
        ).toBe(true);
      }
      for (const match of css.matchAll(/font-family\s*:\s*([^;{}]+)/g)) {
        const value = match[1].trim();
        expect(
          value.startsWith("var(--font-") ||
            value === "var(--button-font)" ||
            value === "inherit",
        ).toBe(true);
      }
    }
  });

  test("principal vivo e desabilitado cinza são o mesmo padrão", () => {
    const gameButton = read("src/ui/GameButton.module.css");
    const battle = read("src/pages/BattleArena/BattleArena.module.css");
    const forge = read(
      "src/pages/Dashboard/components/DuoScreens/DuoScreens.module.css",
    );

    // Dourado do Humberto clareado no root (27/12
    // noite): o Fundir ativo estava apagado demais.
    expect(tokens).toMatch(
      /--button-primary-bg:\s*linear-gradient\(\s*165deg,\s*var\(--color-gold-400\),\s*var\(--color-gold-600\) 72%\s*\);/,
    );
    expect(tokens).toContain("--button-disabled-bg:");
    expect(gameButton).toContain("background: var(--button-primary-bg);");
    expect(gameButton).toContain("background: var(--button-disabled-bg);");
    expect(battle).toContain("background: var(--button-primary-bg);");
    expect(battle).toContain("background: var(--button-disabled-bg);");
    expect(forge).toContain("background: var(--button-primary-bg);");
    expect(forge).toContain("background: var(--button-disabled-bg);");
    // Vivo em repouso, antes do hover (Humberto, 27/12 noite):
    // o véu radial do dashboard apagava Construir/Fundir; os
    // botões de ação da forja ficam acima do véu, iguais ao
    // Aprimorar. Padrão registrado para lembrar.
    const fuse = read(
      "src/pages/Dashboard/components/DuoScreens/FuseRelicsPanel.module.css",
    );
    const fuseTsx = read(
      "src/pages/Dashboard/components/DuoScreens/FuseRelicsPanel.tsx",
    );
    const standards = read("docs/padroes-design.md");
    expect(forge).toMatch(
      /\.forgeButton \{\s*position: relative;\s*z-index: 1;/,
    );
    expect(fuse).toMatch(
      /\.fuseButton \{\s*position: relative;\s*z-index: 1;/,
    );
    expect(fuseTsx).toContain("className={styles.fuseButton}");
    expect(standards).toContain("Vivo já em repouso, antes do hover");
    expect(gameButton).not.toContain("opacity: .35");
    expect(gameButton).not.toContain("opacity:0.35");
  });

  test("reação, vitória e derrota usam o popup dark do root", () => {
    const battleCss = read("src/pages/BattleArena/BattleArena.module.css");
    const battleTsx = read("src/pages/BattleArena/index.tsx");
    const standards = read("docs/padroes-design.md");
    const section = battleCss.slice(
      battleCss.indexOf("Boxes de reação, vitória e derrota"),
    );

    expect(section).toContain("background: var(--popup-bg);");
    expect(section).toContain("border-radius: var(--popup-radius);");
    expect(section).toContain("border-radius: var(--box-radius);");
    expect(section).toContain("border-radius: var(--button-radius);");
    expect(section).toContain("background: var(--button-primary-bg);");
    expect(section).toContain("background: var(--button-secondary-bg);");
    expect(section).toContain("clip-path: none;");
    expect(battleTsx).toContain("styles.battleEndVictory");
    expect(battleTsx).toContain("styles.battleEndDefeat");
    expect(battleTsx).toContain('<GameButton variant="primary" onClick={onRematch}>');
    expect(battleTsx).toContain("<CoinIcon");
    expect(battleTsx).toContain("<MaterialIcon");
    expect(standards).toContain("Boxes de reação, vitória e derrota");
  });

  test("grau no selo circular e painel central sem eixo x", () => {
    const badge = read("src/ui/GradeBadge.module.css");
    const badgeTsx = read("src/ui/GradeBadge.tsx");
    const duo = read(
      "src/pages/Dashboard/components/DuoScreens/DuoScreens.module.css",
    );
    const dashboard = read("src/pages/Dashboard/Dashboard.module.css");
    const userPage = read("src/pages/UserPage/UserPage.module.css");
    const standards = read("docs/padroes-design.md");
    expect(badge).toContain("border-radius: var(--radius-orb);");
    expect(badge).toContain("transform: translate(50%, -50%);");
    expect(badgeTsx).toContain("data-grade-badge");
    expect(duo).toContain("overflow-x: hidden;");
    expect(dashboard).toContain("overflow-x: hidden;");
    // Menu lateral direito do player (28/12): só o y rola.
    expect(userPage).toMatch(
      /\.card \{[^}]*overflow-y: auto;[^}]*overflow-x: hidden;[^}]*overscroll-behavior-x: none;/,
    );
    expect(standards).toContain("meio dentro / meio fora");
    expect(standards).toContain("nunca rola no eixo x");
    expect(standards).toContain("menu lateral direito do player");
  });

  test("AGENTS.md manda ler os padrões antes de qualquer design", () => {
    const agents = read("AGENTS.md");
    const standards = read("docs/padroes-design.md");

    expect(agents).toContain("docs/padroes-design.md");
    expect(agents).toContain("src/styles/design-tokens.css");
    expect(agents).toContain("antes de qualquer mudança visual");
    expect(agents).toContain("Nada solto");
    expect(agents).toContain("Botão principal vivo");
    expect(standards).toContain("src/styles/design-tokens.css");
    expect(standards).toContain("GameButton");
    expect(standards).toContain("DecisionPopup");
    expect(standards).toContain("4px");
    expect(standards).toContain("14px");
  });
});
