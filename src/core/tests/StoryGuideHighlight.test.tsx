import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { readFileSync } from "node:fs";
import ForgePanel from "../../pages/Dashboard/components/DuoScreens/ForgePanel";
import StoryForgeGuide from "../../ui/StoryForgeGuide";
import StorySkillGuide from "../../ui/StorySkillGuide";
import SkillPanel from "../../pages/Dashboard/components/DuoScreens/SkillPanel";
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
    const improve = document.querySelector(
      '[data-guide-highlight="improve"]'
    );
    expect(improve?.textContent).toContain("Aprimorar");
    // Botão de volta ao lugar de antes (Humberto, 31/12):
    // abaixo do card ficou pior, nada de forgeBelowCard.
    expect(document.querySelector("[data-forge-below-card]")).toBeNull();
    expect(document.body.textContent).toContain("Custo");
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
  test("relíquia: escolher é no grau, diálogos da tela de relíquias no topo", async () => {
    const { root } = await render(
      <StoryForgeGuide
        step={3}
        onContinue={() => undefined}
        onGoRelics={() => undefined}
        onGoStory={() => undefined}
      />
    );
    expect(document.body.textContent).toContain("equipe as três");
    expect(document.body.textContent).not.toContain("Quem escolhe");
    // Equipar (3) também no topo, não só o grau (4).
    expect(
      document.querySelector("[data-story-forge-guide='3']")?.className
    ).toContain("guideTop");
    await act(async () =>
      root.render(
        <StoryForgeGuide
          step={4}
          onContinue={() => undefined}
          onGoRelics={() => undefined}
          onGoStory={() => undefined}
        />
      )
    );
    expect(document.body.textContent).toContain("escolha qual quiser");
    expect(
      document.querySelector("[data-story-forge-guide='4']")?.className
    ).toContain("guideTop");
  });

  test("guia de habilidades: trocar, treinar, encerramento", async () => {
    const player = makePlayer();
    const { root } = await render(
      <>
        <SkillPanel player={player} createPlayer={() => undefined} storyGuideStep={0} />
        <StorySkillGuide step={0} onGoStory={() => undefined} />
      </>
    );
    expect(document.body.textContent).toContain("troque uma habilidade por outra");
    expect(document.body.textContent).toContain("raridade da habilidade nova é sorteada");
    expect(document.querySelector('[data-guide-highlight="skill-swap"]')).toBeTruthy();
    await act(async () =>
      root.render(
        <>
          <SkillPanel player={player} createPlayer={() => undefined} storyGuideStep={1} />
          <StorySkillGuide step={1} onGoStory={() => undefined} />
        </>
      )
    );
    expect(document.body.textContent).toContain("treine até o grau II");
    expect(document.querySelector('[data-guide-highlight="skill-train"]')).toBeTruthy();
    await act(async () =>
      root.render(<StorySkillGuide step={2} onGoStory={() => undefined} />)
    );
    expect(document.body.textContent).toContain(
      "um passo mais próximo de dominar seu verdadeiro potencial"
    );
  });
});
