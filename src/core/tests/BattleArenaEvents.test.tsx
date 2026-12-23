import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { PlayerContext } from "../../contexts/PlayerContext";
import { Nexians } from "../../data/NexiansData";

// UI test for Humberto's annotated-capture adjustments (23/12):
// opponent skills hidden behind a toggle, equipment slots visible on
// both bottom corners, and every action explained in an event dialog
// that must be confirmed before play passes to the next player.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function playerProps(name: string, nexianName: string): PlayerProps {
  const data = Nexians.find((nexian) => nexian.name === nexianName)!;
  const nexian = new Nexian(data);
  return {
    id: name,
    name,
    mana: 0,
    nexianSquad: [nexian],
    nexiansAcquired: [data],
    cardsAcquired: [],
    deckBattle: [],
    bag: [],
    battleWins: 0,
  };
}

describe("campo de batalha (captura anotada 23/12)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    window.matchMedia =
      window.matchMedia ??
      ((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      }));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function renderArena() {
    const { default: BattleArena } = await import(
      "../../pages/BattleArena/index"
    );
    const player = new Player(playerProps("Humberto", "Ignis"));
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
          <BattleArena opponent={playerProps("Storm", "Storm")} />
        </PlayerContext.Provider>
      );
    });
  }


  test("habilidades do oponente escondidas até clicar; slots dos dois lados visíveis", async () => {
    await renderArena();

    // Slots on the field, both corners, no sheet needed.
    expect(
      container.querySelector(
        '[aria-label="Slots de equipamento do seu personagem"]'
      )
    ).not.toBeNull();
    expect(
      container.querySelector(
        '[aria-label="Slots de equipamento do oponente"]'
      )
    ).not.toBeNull();

    // Opponent skills: panel absent until the toggle is tapped.
    expect(
      container.querySelector(
        '[aria-label="Habilidades elementais do oponente"]'
      )
    ).toBeNull();
    const toggle = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Ver habilidades do oponente"]'
    );
    expect(toggle).not.toBeNull();
    await act(async () => toggle!.click());
    expect(
      container.querySelector(
        '[aria-label="Habilidades elementais do oponente"]'
      )
    ).not.toBeNull();
  });

  test("ação abre diálogo explicando o que aconteceu e só avança no Continuar", async () => {
    await renderArena();

    const skillButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find(
      (button) =>
        button.textContent?.includes("dano") && !button.disabled
    );
    expect(skillButton).toBeDefined();

    await act(async () => skillButton!.click());

    // Event dialog explains the outcome before the next player acts.
    const dialog = container.querySelector(
      '[aria-label="O que aconteceu na batalha"]'
    );
    expect(dialog).not.toBeNull();
    expect(dialog!.textContent).toContain("Sua ação");
    expect(dialog!.textContent).toMatch(/dano|errou|crítico/i);

    const continueButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((button) => button.textContent?.trim() === "Continuar");
    expect(continueButton).toBeDefined();
    await act(async () => continueButton!.click());
    // Let the exit animation finish, then the dialog is gone (or the
    // next queued event took its place -- never the same one twice).
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 450));
    });
    const after = container.querySelector(
      '[aria-label="O que aconteceu na batalha"]'
    );
    expect(after?.textContent ?? "").not.toContain("Sua ação");
  });
});
