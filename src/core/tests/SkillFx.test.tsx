import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "fs";
import SkillFx from "../../ui/SkillFx";
import { SWAP_FX_DURATION } from "../../ui/skillFxDurations";
import type { SkillRarity } from "../types/NexianTypes";

// Ignis fixo na criação + animação de habilidade (31/12 noite):
// troca explode na cor da raridade sorteada, maior a cada
// raridade; treino sobe em colunas conforme o grau. Efeitos
// diferentes de propósito.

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

describe("Ignis fixo e animação de habilidade", () => {
  test("criação não escolhe nexian: parceiro é sempre o Ignis", () => {
    const create = readFileSync("src/pages/CreatePlayer/index.tsx", "utf8");
    expect(create).toContain('nexian.name === "Ignis"');
    expect(create).toContain("SEU PARCEIRO");
    expect(create).not.toContain("SELECIONAR NEXIAN");
    expect(create).not.toContain("navArrowBtn");
    expect(create).not.toContain("currentIndex");
    // Nome/sexo e tutorial/pular continuam na criação.
    expect(create).toContain("Começar pelo tutorial");
    expect(create).toContain("Pular tutorial");
  });

  test("troca: efeito cresce com a raridade sorteada", async () => {
    const counts: number[] = [];
    for (const rarity of ["common", "rare", "legendary", "elite"] as SkillRarity[]) {
      const host = await renderFx(
        <SkillFx kind="swap" rarity={rarity} grade={1} />
      );
      const fx = host.querySelector('[data-skill-fx="swap"]');
      expect(fx?.getAttribute("data-rarity")).toBe(rarity);
      counts.push(host.querySelectorAll("[data-fx-particle]").length);
    }
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(counts[0]).toBeLessThan(counts[3]);
    expect(SWAP_FX_DURATION.common).toBeLessThan(SWAP_FX_DURATION.elite);
  });

  test("treino: colunas e faíscas crescem com o grau, efeito distinto", async () => {
    const pillars: number[] = [];
    for (const grade of [2, 3, 4] as const) {
      const host = await renderFx(
        <SkillFx kind="train" rarity="rare" grade={grade} />
      );
      const fx = host.querySelector('[data-skill-fx="train"]');
      expect(fx?.getAttribute("data-grade")).toBe(String(grade));
      pillars.push(host.querySelectorAll("[data-fx-pillar]").length);
    }
    expect(pillars).toEqual([4, 5, 6]);
  });

  test("painel dispara o efeito no sucesso de trocar/treinar", () => {
    const panel = readFileSync(
      "src/pages/Dashboard/components/DuoScreens/SkillPanel.tsx",
      "utf8"
    );
    expect(panel).toContain('kind: "train"');
    expect(panel).toContain('kind: "swap"');
    expect(panel).toContain("rarity: result.skill.rarity");
    expect(panel).toContain("grade: result.skill.grade");
    const css = readFileSync("src/ui/SkillFx.module.css", "utf8");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toContain("--skill-fx-swap-elite");
  });
});
