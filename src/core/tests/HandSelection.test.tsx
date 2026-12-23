import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { PlayerContext } from "../../contexts/PlayerContext";
import { Nexians } from "../../data/NexiansData";
import { cardByName } from "../../data/NexianCards";

// Regression (Humberto, 23/12: "Não tá dando para selecionar os
// cards em batalha"): the hand scroller captured the pointer on
// pointerdown, retargeting pointerup/click away from the card
// button. Capture must happen only after a real drag starts; a
// plain click plays the card, a drag pans without playing.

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

function pointer(
  type: string,
  init: { clientX: number; buttons?: number }
): Event {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, {
    pointerId: 7,
    pointerType: "mouse",
    button: 0,
    buttons: init.buttons ?? 1,
    clientX: init.clientX,
    clientY: 0,
  });
  return event;
}

describe("seleção de cartas na mão (23/12)", () => {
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
    const card = container.querySelector<HTMLButtonElement>(
      'button[data-card-name="Espada Curta"]'
    );
    expect(card).not.toBeNull();
    return card!;
  }

  test("clique simples não captura o ponteiro e joga a carta", async () => {
    const card = await renderArena();
    const scroller = card.closest("div")!.parentElement!.parentElement!;
    const capture = jest.fn();
    scroller.setPointerCapture = capture;

    await act(async () => {
      card.dispatchEvent(pointer("pointerdown", { clientX: 100 }));
      card.dispatchEvent(pointer("pointerup", { clientX: 100, buttons: 0 }));
    });
    expect(capture).not.toHaveBeenCalled();

    await act(async () => card.click());
    // Materialized: the equipment slot now names the card.
    expect(
      container.querySelector(
        '[aria-label^="Espada Curta em"]'
      )
    ).not.toBeNull();
  });

  test("arrastar rola a mão sem jogar a carta", async () => {
    const card = await renderArena();
    const scroller = card.closest("div")!.parentElement!.parentElement!;
    const capture = jest.fn();
    scroller.setPointerCapture = capture;

    await act(async () => {
      card.dispatchEvent(pointer("pointerdown", { clientX: 200 }));
      card.dispatchEvent(pointer("pointermove", { clientX: 140 }));
      card.dispatchEvent(pointer("pointerup", { clientX: 140, buttons: 0 }));
    });
    // Capture only after the drag threshold, and the strip panned.
    expect(capture).toHaveBeenCalledTimes(1);
    expect(scroller.scrollLeft).toBe(60);

    // The click the drag produces is swallowed: nothing materializes.
    await act(async () => card.click());
    expect(
      container.querySelector('[aria-label^="Espada Curta em"]')
    ).toBeNull();
  });
});
