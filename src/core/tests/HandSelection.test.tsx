import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { PlayerContext } from "../../contexts/PlayerContext";
import { Nexians } from "../../data/NexiansData";
import { ignisStageStats } from "../services/NexianEvolution";
import { cardByName } from "../../data/NexianCards";

// Deck slide selection (Humberto, 27/12): no fixed hand — the deck
// button bottom-left raises the cards big, and a plain click in the
// slide materializes the card into its slot.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function props(name: string, nexianName: string, deck: string[] = []): PlayerProps {
  const template = Nexians.find((nexian) => nexian.name === nexianName)!;
  // Cenários antigos assumem o Ignis de antes da Fase 8, que hoje
  // é o estágio 2 (save migrado) -- velocidade decide quem abre.
  const data =
    nexianName === "Ignis"
      ? { ...template, stage: 2, stats: ignisStageStats(2) }
      : template;
  const cards = deck.map((cardName) => cardByName(cardName)!);
  return {
    id: name,
    name,
    mana: 0,
    nexianSquad: [new Nexian(data)],
    nexiansAcquired: [data],
    cardsAcquired: cards,
    deckBattle: cards,
    bag: [],
    battleWins: 0,
  };
}

describe("seleção de cartas no deck (27/12)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })) as typeof window.matchMedia;
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function renderArena(
    deck: string[] = ["Espada Curta", "Elmo de Ferro"]
  ) {
    const { default: BattleArena } = await import(
      "../../pages/BattleArena/index"
    );
    const player = new Player(props("Humberto", "Ignis", deck));
    await act(async () => {
      root.render(
        <PlayerContext.Provider
          value={{
            player,
            setPlayer: jest.fn(),
            getPlayer: () => player,
            createPlayer: jest.fn(),
          }}
        >
          <BattleArena opponent={props("Storm", "Storm")} />
        </PlayerContext.Provider>
      );
    });
    // Cards rest inside the deck: nothing to click until it opens.
    expect(
      container.querySelector(`button[data-card-name="${deck[0]}"]`)
    ).toBeNull();
    const deckButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label^="Abrir deck"]'
    );
    expect(deckButton).not.toBeNull();
    await act(async () => deckButton!.click());
    const card = container.querySelector<HTMLButtonElement>(
      `button[data-card-name="${deck[0]}"]`
    );
    expect(card).not.toBeNull();
    return card!;
  }

  test("slot vazio abre o mostrador filtrado e troca de slot sem fechar", async () => {
    const { default: BattleArena } = await import(
      "../../pages/BattleArena/index"
    );
    const player = new Player(
      props("Humberto", "Ignis", ["Espada Curta", "Elmo de Ferro"])
    );
    await act(async () => {
      root.render(
        <PlayerContext.Provider
          value={{
            player,
            setPlayer: jest.fn(),
            getPlayer: () => player,
            createPlayer: jest.fn(),
          }}
        >
          <BattleArena opponent={props("Storm", "Storm")} />
        </PlayerContext.Provider>
      );
    });
    const headSlot = container.querySelector<HTMLButtonElement>(
      '[data-slot-side="player1"][data-slot="head"]'
    );
    expect(headSlot).not.toBeNull();
    expect(headSlot!.disabled).toBe(false);
    await act(async () => headSlot!.click());
    // Filtered to the helmet slot: only the helmet card shows, and
    // the deck button STAYS visible while the slide is open (27/12).
    expect(
      container.querySelector('button[data-card-name="Elmo de Ferro"]')
    ).not.toBeNull();
    expect(
      container.querySelector('button[data-card-name="Espada Curta"]')
    ).toBeNull();
    const deck = container.querySelector<HTMLButtonElement>(
      'button[aria-label^="Abrir deck"]'
    );
    expect(deck).not.toBeNull();
    expect(deck!.getAttribute("aria-hidden")).toBeNull();
    expect(deck!.disabled).toBe(false);
    // Slide navigation arrows page the cards (27/12).
    expect(
      container.querySelector('button[aria-label="Cartas anteriores"]')
    ).not.toBeNull();
    expect(
      container.querySelector('button[aria-label="Próximas cartas"]')
    ).not.toBeNull();
    // Switching slot with the slide open refilters in place.
    const handSlot = container.querySelector<HTMLButtonElement>(
      '[data-slot-side="player1"][data-slot="rightHand"]'
    );
    await act(async () => handSlot!.click());
    expect(
      container.querySelector('button[data-card-name="Espada Curta"]')
    ).not.toBeNull();
    expect(
      container.querySelector('button[data-card-name="Elmo de Ferro"]')
    ).toBeNull();
    // Deck never left; closing just closes the slide.
    const close = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Fechar cartas"]'
    );
    await act(async () => close!.click());
    expect(
      container.querySelector('button[aria-label^="Abrir deck"]')
    ).not.toBeNull();
  });

  test("tocar fora fecha o mostrador, menos em card, slot e botão", async () => {
    const card = await renderArena();
    const showcase = () =>
      container.querySelector('[data-card-showcase]');
    const pointerDown = async (el: Element) => {
      await act(async () => {
        el.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true })
        );
      });
    };
    expect(showcase()).not.toBeNull();
    // Card: dentro do mostrador, não fecha.
    await pointerDown(card);
    expect(showcase()).not.toBeNull();
    // Slot: refiltra no clique, o toque não fecha antes.
    const headSlot = container.querySelector(
      '[data-slot-side="player1"][data-slot="head"]'
    )!;
    await pointerDown(headSlot);
    expect(showcase()).not.toBeNull();
    // Botão fora do mostrador (deck): ação própria, não é fora.
    const deck = container.querySelector(
      'button[aria-label^="Fechar deck"], button[aria-label^="Abrir deck"]'
    )!;
    await pointerDown(deck);
    expect(showcase()).not.toBeNull();
    // Fora de verdade (fundo da faixa/cena): fecha.
    const strip = container.querySelector(
      'section[aria-label="Deck, equipamentos e habilidades"]'
    )!;
    await pointerDown(strip);
    expect(showcase()).toBeNull();
  });

  test("clicar na habilidade fecha o mostrador antes da ação", async () => {
    await renderArena();
    expect(container.querySelector("[data-card-showcase]")).not.toBeNull();
    const skill = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find(
      (button) =>
        button.className.includes("skillPlaque") && !button.disabled
    );
    expect(skill).not.toBeNull();
    await act(async () => skill!.click());
    expect(container.querySelector("[data-card-showcase]")).toBeNull();
  });

  test("mobile: clique materializa direto; detalhe só pressionando", async () => {
    window.matchMedia = ((query: string) => ({
      matches: query === "(hover: none) and (pointer: coarse)",
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })) as typeof window.matchMedia;
    const card = await renderArena();
    // Pressionar: carta no centro com explicação ao lado, sem
    // botões de confirmar; soltar fecha.
    await act(async () => {
      card.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 420));
    });
    const explanation = container.querySelector(
      '[data-card-explanation="Espada Curta"]'
    );
    expect(explanation).not.toBeNull();
    expect(explanation!.textContent).toContain("Espada Curta");
    expect(explanation!.className).toContain("pressInfo");
    expect(
      Array.from(container.querySelectorAll("button")).some((button) =>
        button.textContent?.includes("Materializar card")
      )
    ).toBe(false);
    await act(async () => {
      window.dispatchEvent(new Event("pointerup"));
    });
    expect(container.querySelector("[data-card-press-preview]")).toBeNull();
    // O clique do soltar não materializa.
    await act(async () => card.click());
    expect(container.querySelector("[data-card-showcase]")).not.toBeNull();
    // Clique seguinte materializa direto (gasta a última mana
    // e o mostrador fecha sozinho).
    await act(async () => card.click());
    expect(container.querySelector("[data-card-showcase]")).toBeNull();
  });

  test("gastar a última mana fecha o mostrador sozinho", async () => {
    const card = await renderArena();
    expect(container.querySelector("[data-card-showcase]")).not.toBeNull();
    // Round 1: 1 de mana, Espada Curta custa 1 — sobra 0 e o outro
    // card (Elmo de Ferro, custo 1) não cabe mais (Humberto, 27/12).
    await act(async () => card.click());
    expect(container.querySelector("[data-card-showcase]")).toBeNull();
  });

  test("biológica sem HP não segura o mostrador aberto sem mana", async () => {
    // Biológica custa 0 de mana (paga HP): dois pactos híbridos
    // deixam o HP abaixo do terceiro pacto; gastar a última mana
    // na Espada fecha o mostrador (Humberto, 27/12).
    await renderArena([
      "Espada Curta",
      "Alma Biológica",
      "Pacto das Sombras",
      "Sacrifício Eterno",
    ]);
    const clickCard = async (name: string) => {
      const button = container.querySelector<HTMLButtonElement>(
        `button[data-card-name="${name}"]`
      );
      expect(button).not.toBeNull();
      await act(async () => button!.click());
      // Materialize animation holds input ~1s on the field.
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 1150));
      });
    };
    await clickCard("Alma Biológica");
    await clickCard("Pacto das Sombras");
    expect(container.querySelector("[data-card-showcase]")).not.toBeNull();
    await clickCard("Espada Curta");
    expect(container.querySelector("[data-card-showcase]")).toBeNull();
  });

  test("filtro de slot sem card jogável mostrado fecha ao materializar", async () => {
    await renderArena(["Elmo de Ferro", "Alma Biológica"]);
    const headSlot = container.querySelector<HTMLButtonElement>(
      '[data-slot-side="player1"][data-slot="head"]'
    );
    await act(async () => headSlot!.click());
    const helmet = container.querySelector<HTMLButtonElement>(
      'button[data-card-name="Elmo de Ferro"]'
    );
    expect(helmet).not.toBeNull();
    // Materializa o elmo (mana 1 -> 0): nenhum card do filtro de
    // elmo continua jogável, o mostrador fecha (Humberto, 27/12).
    await act(async () => helmet!.click());
    expect(container.querySelector("[data-card-showcase]")).toBeNull();
  });

  test("clique no card do deck materializa no slot", async () => {
    const card = await renderArena();
    await act(async () => card.click());
    // Materialized: the equipment slot now names the card, filled,
    // with the type glyph in the bottom-center badge.
    const slot = container.querySelector(
      '[aria-label^="Espada Curta em"]'
    );
    expect(slot).not.toBeNull();
    expect(slot!.getAttribute("data-filled")).toBe("true");
    expect(
      slot!.querySelector('[data-glyph-position="bottom-center"]')
    ).not.toBeNull();
  });
});
