import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import ForgePanel from "../../pages/Dashboard/components/DuoScreens/ForgePanel";
import StoryForgeGuide from "../../ui/StoryForgeGuide";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Guia pós-missão 2 (Humberto, 31/12): no Aprimorar o
 * destaque vai primeiro no botão do deck ("você pode escolher
 * qualquer card do seu deck") e, depois de escolher, no botão
 * Aprimorar, com o diálogo no canto superior. Tutorial 1
 * termina direto na fase 2, sem clicar no mapa.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makePlayer(): Player {
  const template = JSON.parse(JSON.stringify(Nexians[0]));
  return new Player({
    id: "p1",
    name: "Humberto",
    nexianSquad: [new Nexian(template)],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [template],
    cardsAcquired: [...starterCards],
    decks: [
      {
        id: "starter",
        name: "Deck Iniciante",
        cards: starterCards.map((card) => card.name),
      },
    ],
    devAllCards: false,
    humanGender: "male",
    economy: {
      coins: 5000,
      jewels: 0,
      energy: 30,
      energyUpdatedAt: Date.now(),
      materials: { "metal-common": 99 },
      seenMaterialIds: ["metal-common"],
      artifacts: [],
    },
  } as never);
}

async function render(element: React.ReactElement) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(element));
  return { host, root };
}

async function click(element: Element | null | undefined) {
  expect(element).toBeTruthy();
  await act(async () => {
    element!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

describe("guia do aprimorar e tutorial 1 direto para a fase 2", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("destaque no botão do deck, depois no Aprimorar", async () => {
    const player = makePlayer();
    let chosen = 0;
    const { root } = await render(
      <ForgePanel
        player={player}
        createPlayer={() => undefined}
        storyGuideStep={0}
        storyGuideCardChosen={false}
        onStoryGuideCardChosen={() => {
          chosen += 1;
        }}
      />
    );
    const deckButton = document.querySelector(
      '[data-guide-highlight="deck"]'
    );
    expect(deckButton?.textContent).toContain("Deck 1");
    expect(
      document.querySelector('[data-guide-highlight="improve"]')
    ).toBeNull();

    await click(deckButton);
    const pick = document.querySelector("[data-card-name]");
    await click(pick);
    expect(chosen).toBe(1);

    await act(async () =>
      root.render(
        <ForgePanel
          player={player}
          createPlayer={() => undefined}
          storyGuideStep={0}
          storyGuideCardChosen
          onStoryGuideCardChosen={() => {
            chosen += 1;
          }}
        />
      )
    );
    expect(
      document.querySelector('[data-guide-highlight="deck"]')
    ).toBeNull();
    expect(
      document.querySelector('[data-guide-highlight="improve"]')
        ?.textContent
    ).toContain("Aprimorar");
  });

  test("diálogo do passo 0 muda depois de escolher o card", async () => {
    const { root } = await render(
      <StoryForgeGuide
        step={0}
        onContinue={() => undefined}
        onGoRelics={() => undefined}
        onGoStory={() => undefined}
      />
    );
    expect(document.body.textContent).toContain(
      "Você pode escolher qualquer card do seu deck"
    );
    await act(async () =>
      root.render(
        <StoryForgeGuide
          step={0}
          cardChosen
          onContinue={() => undefined}
          onGoRelics={() => undefined}
          onGoStory={() => undefined}
        />
      )
    );
    expect(document.body.textContent).toContain(
      "Pode apertar Aprimorar quantas vezes forem necessárias"
    );
    expect(
      document.querySelector("[data-story-forge-card-chosen]")
    ).toBeTruthy();
  });

  test("fim do tutorial 1 navega direto para a fase 2", () => {
    const dashboard = readFileSync(
      "src/pages/Dashboard/index.tsx",
      "utf8"
    );
    expect(dashboard).toContain('navigate("/historia?fase=2")');
    const story = readFileSync("src/pages/StoryMode/index.tsx", "utf8");
    expect(story).toContain('searchParams.get("fase")');
    expect(story).toContain("startStage(stage)");
  });
});
