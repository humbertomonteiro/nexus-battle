import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import RewardChest from "../../ui/RewardChest";
import {
  REWARD_CHEST_MIN_ITEMS,
  sortChestItems,
} from "../../ui/rewardChestItems";
import { nexianPoseWide } from "../../ui/nexianArt";
import { STORY_CHAPTER1, storyCoach } from "../services/StoryMode";

/**
 * Baú e ajustes do tutorial (Humberto, 31/12): baú com 3+
 * itens do comum para o raro e RECOLHER; pose larga do
 * Drakony com escala própria; coach sem fala meta de tutorial;
 * replay sem tutorial e derrota com dicas travados na fonte.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const items = [
  { name: "Lendário", rank: 4, icon: <span /> },
  { name: "EXP", rank: 0, icon: <span /> },
  { name: "Comum", quantity: 3, rank: 1, icon: <span /> },
  { name: "Raro", rank: 3, icon: <span /> },
];

describe("baú de recompensas e ajustes 31/12", () => {
  test("limite 3+ e ordem comum para raro, melhor por último", () => {
    expect(REWARD_CHEST_MIN_ITEMS).toBe(3);
    expect(sortChestItems(items).map((item) => item.name)).toEqual([
      "EXP",
      "Comum",
      "Raro",
      "Lendário",
    ]);
  });

  test("toque abre, toque pula e RECOLHER fecha", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    let collected = false;
    await act(async () =>
      root.render(
        <RewardChest items={items} onCollect={() => (collected = true)} />
      )
    );
    expect(host.textContent).toContain("Toque para abrir");
    const chest = host.querySelector("[data-reward-chest] button");
    await act(async () => {
      chest!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    // Segundo toque pula a sequência para a grade completa.
    await act(async () => {
      chest!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    const shown = [...host.querySelectorAll("[data-chest-item]")].map((el) =>
      el.getAttribute("data-chest-item")
    );
    expect(shown).toEqual(["EXP", "Comum", "Raro", "Lendário"]);
    expect(host.textContent).toContain("Comum ×3");
    const collect = [...host.querySelectorAll("button")].find((button) =>
      button.textContent?.includes("Recolher")
    );
    expect(collect).toBeTruthy();
    await act(async () => {
      collect!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(collected).toBe(true);
    await act(async () => root.unmount());
  });

  test("pose larga só do Drakony deitado", () => {
    expect(nexianPoseWide("Drakony Fugitivo")).toBe(true);
    expect(nexianPoseWide("Drakony Desconhecido")).toBe(true);
    expect(nexianPoseWide("Ignis")).toBe(false);
    expect(nexianPoseWide("Storm")).toBe(false);
  });

  test("coach sem fala meta de tutorial ou de não perder", () => {
    const flags = {
      skillUsed: true,
      skillsUsed: 1,
      shieldReaction: true,
      weaponMaterialized: true,
      anyCardMaterialized: true,
      chestMaterialized: true,
      helmetMaterialized: true,
      gauntletsMaterialized: true,
      chestReaction: true,
      helmetReaction: true,
      counterReaction: true,
      evolved: false,
      anyReaction: true,
    } as never;
    const ctx = {
      round: 2,
      mana: 2,
      manaCap: 2,
      isPlayerTurn: true,
      pendingReaction: false,
    };
    for (const stage of STORY_CHAPTER1) {
      const line = storyCoach(stage, flags, ctx);
      if (!line) continue;
      expect(line.text).not.toMatch(
        /tutorial|ninguém vence|não vai perder|luta de verdade|vença de verdade|é treino/i
      );
    }
  });

  test("replay sem tutorial, derrota com dicas, estrelas com seta", () => {
    const arena = readFileSync("src/pages/BattleArena/index.tsx", "utf8");
    expect(arena).toContain("!story.replay");
    expect(arena).toContain("storyRewardInfo?.firstCompletion");
    expect(arena).toContain("data-defeat-tips");
    expect(arena).toContain("Verifique se está usando os melhores");
    expect(arena).not.toContain("Sem perda: tente de novo");
    const storyPage = readFileSync("src/pages/StoryMode/index.tsx", "utf8");
    expect(storyPage).toContain(
      "replay: player.story.completed.includes(selected.id)"
    );
    expect(storyPage).toContain("starsToggle");
    expect(storyPage).toContain("startWrap");
    const skillGuide = readFileSync("src/ui/StorySkillGuide.tsx", "utf8");
    expect(skillGuide).toContain("raridade da habilidade nova é sorteada");
    expect(skillGuide).toContain("sempre começa no grau I");
    const skillPanel = readFileSync(
      "src/pages/Dashboard/components/DuoScreens/SkillPanel.tsx",
      "utf8"
    );
    // Trocar primeiro (passo 0), treinar depois (passo 1).
    expect(skillPanel).toContain('data-guide-highlight={storyGuideStep === 1 ? "skill-train-confirm"');
    expect(skillPanel).toContain('data-guide-highlight={storyGuideStep === 0 ? "skill-swap-confirm"');
    expect(skillPanel).toContain('"skill-swap-confirm"');
  });
});
