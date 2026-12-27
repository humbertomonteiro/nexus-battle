import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { PlayerContext } from "../../contexts/PlayerContext";
import { Nexians } from "../../data/NexiansData";

// UI test for leaving a battle: confirmation first, then the callback
// returns to opponent choice without reward/result registration.
// CSS modules are presentation-only here and are mapped to a
// class-name proxy in jest.config.js; the tree itself is real.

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

describe("sair da partida", () => {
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

  test("pede confirmação e sai sem recompensa nem resultado registrado", async () => {
    const { default: BattleArena } = await import(
      "../../pages/BattleArena/index"
    );
    const player = new Player(playerProps("Humberto", "Ignis"));
    const createPlayer = jest.fn();
    const onLeaveBattle = jest.fn();

    await act(async () => {
      root.render(
        <PlayerContext.Provider
          value={{
            player,
            setPlayer: jest.fn(),
            getPlayer: () => player,
            createPlayer,
          }}
        >
          <BattleArena
            opponent={playerProps("Storm", "Storm")}
            onLeaveBattle={onLeaveBattle}
          />
        </PlayerContext.Provider>
      );
    });

    // Exit lives inside the hamburger menu (27/12).
    const menuButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Menu da batalha"]'
    );
    expect(menuButton).not.toBeNull();
    await act(async () => menuButton!.click());
    const leaveButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Sair da partida"]'
    );
    expect(leaveButton).not.toBeNull();

    await act(async () => leaveButton!.click());
    expect(container.textContent).toContain("Sair da partida?");
    expect(container.textContent).toContain("sem recompensa");
    expect(onLeaveBattle).not.toHaveBeenCalled();

    const continueButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find((button) => button.textContent?.includes("Continuar batalha"));
    await act(async () => continueButton!.click());
    expect(container.textContent).not.toContain("Sair da partida?");
    expect(onLeaveBattle).not.toHaveBeenCalled();

    await act(async () => menuButton!.click());
    const leaveAgain = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Sair da partida"]'
    );
    await act(async () => leaveAgain!.click());
    const confirmButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button")
    ).find(
      (button) =>
        button.textContent?.trim() === "Sair da partida" &&
        button.getAttribute("aria-label") !== "Sair da partida"
    );
    await act(async () => confirmButton!.click());

    expect(onLeaveBattle).toHaveBeenCalledTimes(1);
    expect(createPlayer).not.toHaveBeenCalled();
    expect(player.battleWins).toBe(0);
  });
});
