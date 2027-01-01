import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import { Nexians } from "../../data/NexiansData";
import { starterCards } from "../../data/NexianCards";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import {
  STORY_CHAPTER1,
  chapterStarChest,
  chapterStarChestDue,
  emptyStoryFlags,
  newStoryState,
  normalizeStoryState,
  personalizeStoryLine,
  personalizeStoryText,
  skippedTutorialStoryState,
  storyOutcome,
  storyReward,
  storyTrainingNexianNames,
  trainingUnlocked,
  type StoryBattleSnapshot,
} from "../services/StoryMode";
import NexianFigure from "../../ui/NexianFigure";
import StorySpeech from "../../ui/StorySpeech";
import { PlayerContext } from "../../contexts/PlayerContext";

/**
 * Rodada 31/12 (noite): Drakony grande só na batalha; baú só
 * na primeira vez da missão e baú especial de 3★ no capítulo;
 * nome/sexo escolhidos na história; começar pelo tutorial ou
 * pular (sem explicação, sem interrupção, deck liberado);
 * treinamento no segundo nó só com personagens da história;
 * pontos explicados na primeira ida ao início.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const snap = (
  partial: Partial<StoryBattleSnapshot> = {}
): StoryBattleSnapshot => ({
  round: 1,
  playerHpPercent: 100,
  enemyHpPercent: 100,
  playerDown: false,
  enemyDown: false,
  ...partial,
});

function makePlayer(
  story = newStoryState(),
  name = "Lia",
  humanGender: "male" | "female" = "female"
): Player {
  const ignis = Nexians.find((n) => n.name === "Ignis")!;
  const props: PlayerProps = {
    id: "test-player",
    name,
    nexiansAcquired: [ignis],
    nexianSquad: [new Nexian(ignis)],
    mana: 1,
    bag: [],
    cardsAcquired: starterCards,
    deckBattle: starterCards,
    battleWins: 0,
    humanGender,
    story,
  };
  return new Player(props);
}

describe("identidade, pular tutorial, baús e treinamento (31/12)", () => {
  test("nome escolhido substitui Aren/Voss em fala e texto", () => {
    expect(personalizeStoryText("Aren Voss, Aren! Voss!", "Lia")).toBe(
      "Lia, Lia! Lia!"
    );
    const line = personalizeStoryLine(
      { speaker: "Aren Voss", text: "Vamos, Ignis.", mentions: ["Aren Voss"] },
      "Lia"
    );
    expect(line.speaker).toBe("Lia");
    expect(line.mentions).toEqual(["Lia"]);
    expect(personalizeStoryText("Aren", "")).toBe("Aren");
  });

  test("cena mostra nome e arte do sexo escolhido", async () => {
    const player = makePlayer();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () =>
      root.render(
        <PlayerContext.Provider
          value={{
            player,
            setPlayer: () => undefined,
            getPlayer: () => player,
            createPlayer: () => undefined,
          }}
        >
          <StorySpeech
            line={{ speaker: "Kael Adller", text: "Olha só, Voss." }}
            cast={["Aren Voss", "Kael Adller"]}
          />
        </PlayerContext.Provider>
      )
    );
    expect(host.textContent).toContain("Olha só, Lia.");
    expect(host.textContent).toContain("Lia");
    expect(host.textContent).not.toContain("Aren");
    const img = host.querySelector("img");
    expect(img?.getAttribute("src")).toContain("alchemist-female");
    await act(async () => root.unmount());
  });

  test("Drakony largo só com battlePose; fora volta ao tamanho", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () =>
      root.render(
        <>
          <NexianFigure name="Drakony Desconhecido" element="earth" />
          <NexianFigure name="Drakony Desconhecido" element="earth" battlePose />
        </>
      )
    );
    const poses = [...host.querySelectorAll("[data-pose]")].map((el) =>
      el.getAttribute("data-pose")
    );
    expect(poses).toEqual(["tall", "wide"]);
    await act(async () => root.unmount());
  });

  test("pular tutorial abre sistemas e batalha não interrompe", () => {
    const state = skippedTutorialStoryState();
    expect(state.tutorialSkipped).toBe(true);
    expect(state.prologueSeen).toBe(true);
    expect(Object.values(state.unlocks).every(Boolean)).toBe(true);
    const flags = emptyStoryFlags();
    // Fase 1 sem tutorial: 35% não encerra; só alguém caindo.
    expect(
      storyOutcome(STORY_CHAPTER1[0], snap({ enemyHpPercent: 20 }), flags, {
        noTutorial: true,
      })
    ).toBeNull();
    expect(
      storyOutcome(STORY_CHAPTER1[0], snap({ enemyDown: true }), flags, {
        noTutorial: true,
      })
    ).toBe("completed");
    expect(
      storyOutcome(STORY_CHAPTER1[2], snap({ playerDown: true }), flags, {
        noTutorial: true,
      })
    ).toBe("defeat");
    const create = readFileSync("src/pages/CreatePlayer/index.tsx", "utf8");
    expect(create).toContain("Começar pelo tutorial");
    expect(create).toContain("Pular tutorial");
    expect(create).toContain('navigate("/historia")');
    const arena = readFileSync("src/pages/BattleArena/index.tsx", "utf8");
    expect(arena).toContain("!story.noTutorial");
    // Baú só primeira vez ou baú especial do capítulo.
    expect(arena).toContain("storyRewardInfo?.starChest");
  });

  test("repetir paga drop menor, escalando com a fase", () => {
    const early = storyReward(STORY_CHAPTER1[0], 3, 3, false);
    const late = storyReward(STORY_CHAPTER1[4], 3, 3, false);
    expect(early.coins).toBeLessThan(
      storyReward(STORY_CHAPTER1[0], 0, 3, true).coins
    );
    expect(late.coins).toBeGreaterThan(early.coins);
    expect(early.xp).toBe(0);
  });

  test("baú especial: 3★ em tudo paga uma vez por capítulo", () => {
    const player = makePlayer();
    let starChest = null as ReturnType<Player["completeStoryStage"]>["starChest"];
    for (const stage of STORY_CHAPTER1)
      starChest = player.completeStoryStage(stage, 3).starChest;
    expect(starChest?.chapter).toBe(1);
    expect(starChest?.coins).toBe(chapterStarChest(1).coins);
    expect(player.story.starChestsClaimed).toEqual([1]);
    expect(player.realEconomy.materials["relic-fragment"]).toBeGreaterThanOrEqual(
      chapterStarChest(1).materials["relic-fragment"]
    );
    // Repetir não paga o baú de novo.
    expect(player.completeStoryStage(STORY_CHAPTER1[4], 3).starChest).toBeNull();
    expect(chapterStarChestDue(player.story, 1)).toBeNull();
    expect(chapterStarChest(2).coins).toBeGreaterThan(chapterStarChest(1).coins);
  });

  test("treinamento libera no segundo nó, só personagens da história", () => {
    const state = newStoryState();
    expect(trainingUnlocked(state)).toBe(false);
    state.completed.push("cap1-fase1");
    expect(trainingUnlocked(state)).toBe(false);
    expect(storyTrainingNexianNames(state)).toEqual(["Amber"]);
    state.completed.push("cap1-fase2");
    expect(trainingUnlocked(state)).toBe(true);
    expect(storyTrainingNexianNames(state)).toEqual(["Amber", "Storm"]);
    expect(trainingUnlocked(skippedTutorialStoryState())).toBe(true);
    const duo = readFileSync(
      "src/pages/Dashboard/components/DuoScreens/index.tsx",
      "utf8"
    );
    expect(duo).toContain("trainingUnlocked(player.story)");
  });

  test("estado novo sobrevive à normalização; pontos na primeira home", () => {
    const raw = {
      ...skippedTutorialStoryState(),
      starChestsClaimed: [1, 9, "x"],
    };
    const normalized = normalizeStoryState(raw);
    expect(normalized.tutorialSkipped).toBe(true);
    expect(normalized.starChestsClaimed).toEqual([1]);
    const dashboard = readFileSync("src/pages/Dashboard/index.tsx", "utf8");
    expect(dashboard).toContain("StoryPointsGuide");
    expect(dashboard).toContain("homePointsGuideSeen");
    const guide = readFileSync("src/ui/StoryPointsGuide.tsx", "utf8");
    expect(guide).toContain("pontos do humano");
    expect(guide).toContain("HUMAN_STAT_POINTS_PER_LEVEL");
  });
});
