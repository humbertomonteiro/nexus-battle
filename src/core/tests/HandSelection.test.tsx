import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { PlayerContext } from "../../contexts/PlayerContext";
import { Nexians } from "../../data/NexiansData";
import { cardByName } from "../../data/NexianCards";

// Deck slide selection (Humberto, 27/12): no fixed hand — the deck
// button bottom-left raises the cards big, and a plain click in the
// slide materializes the card into its slot.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function props(name: string, nexianName: string, deck: string[] = []): PlayerProps {
  const data = Nexians.find((nexian) => nexian.name === nexianName)!;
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

  async function renderArena() {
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
    // Cards rest inside the deck: nothing to click until it opens.
    expect(
      container.querySelector('button[data-card-name="Espada Curta"]')
    ).toBeNull();
    const deck = container.querySelector<HTMLButtonElement>(
      'button[aria-label^="Abrir deck"]'
    );
    expect(deck).not.toBeNull();
    await act(async () => deck!.click());
    const card = container.querySelector<HTMLButtonElement>(
      'button[data-card-name="Espada Curta"]'
    );
    expect(card).not.toBeNull();
    return card!;
  }

  test("clique no card do deck materializa no slot", async () => {
    const card = await renderArena();
    await act(async () => card.click());
    // Materialized: the equipment slot now names the card, filled,
    // with the type glyph in the corner badge.
    const slot = container.querySelector(
      '[aria-label^="Espada Curta em"]'
    );
    expect(slot).not.toBeNull();
    expect(slot!.getAttribute("data-filled")).toBe("true");
    expect(
      slot!.querySelector('[data-glyph-position="corner"]')
    ).not.toBeNull();
  });
});
