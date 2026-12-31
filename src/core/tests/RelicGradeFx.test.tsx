import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "fs";
import RelicGradeFx from "../../ui/RelicGradeFx";
import { RELIC_GRADE_FX_DURATION } from "../../ui/relicGradeFxDurations";

// Animação de grau da relíquia (31/12 noite): mesmo padrão do
// treino de habilidade — colunas douradas subindo, crescendo
// com o grau novo (II < III, anel duplo no III).

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

async function renderFx(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<>{node}</>);
  });
  return host;
}

describe("Animação de grau da relíquia", () => {
  test("colunas, faíscas e duração crescem do grau II para o III", async () => {
    const pillars: number[] = [];
    const sparks: number[] = [];
    for (const grade of [2, 3] as const) {
      const host = await renderFx(<RelicGradeFx grade={grade} />);
      const fx = host.querySelector('[data-relic-fx="grade"]');
      expect(fx?.getAttribute("data-grade")).toBe(String(grade));
      pillars.push(host.querySelectorAll("[data-fx-pillar]").length);
      sparks.push(host.querySelectorAll("[data-fx-particle]").length);
    }
    expect(pillars[0]).toBeLessThan(pillars[1]);
    expect(sparks[0]).toBeLessThan(sparks[1]);
    expect(RELIC_GRADE_FX_DURATION[2]!).toBeLessThan(
      RELIC_GRADE_FX_DURATION[3]!
    );
  });

  test("dispara só no sucesso de Melhorar grau, sobre o círculo", () => {
    const panel = readFileSync(
      "src/pages/Dashboard/components/DuoScreens/RelicPanel.tsx",
      "utf8"
    );
    const improve = panel.slice(panel.indexOf("const improve"));
    // Falha retorna antes; o efeito só entra depois do ok.
    expect(improve.indexOf("if (!result.ok)")).toBeLessThan(
      improve.indexOf("setGradeFx")
    );
    expect(panel).toContain("<RelicGradeFx");
    expect(panel).toContain("gradeFx?.uid === relic.uid");
    const css = readFileSync("src/ui/RelicGradeFx.module.css", "utf8");
    expect(css).toContain("pointer-events: none");
    expect(css).toContain("prefers-reduced-motion");
    const tokens = readFileSync("src/styles/design-tokens.css", "utf8");
    expect(tokens).toContain("--relic-fx-grade:");
  });
});
