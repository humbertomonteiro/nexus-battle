import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { parseBattleLogMessage } from "../../ui/logText";
import BattleToasts from "../../ui/BattleToast";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { PlayerContext } from "../../contexts/PlayerContext";
import { Nexians } from "../../data/NexiansData";
import { cardByName } from "../../data/NexianCards";

// Battle notices as toast + readable history (Humberto, 27/12):
// attacking again by speed, effect applied and insufficient mana
// announce in a discreet box that leaves on its own; the history
// reads icon + name + value, never a paragraph.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe("histórico legível: ícone + nome + valor (27/12)", () => {
  test("dano vira habilidade, quem → quem e número negativo", () => {
    expect(
      parseBattleLogMessage(
        "💥 Ignis usou Projeção de Fogo I e causou 25 de dano em Varkoth!"
      )
    ).toEqual({
      kind: "damage",
      title: "Projeção de Fogo I",
      detail: "Ignis → Varkoth",
      value: "-25",
    });
  });

  test("efeito aplicado carrega nome e elemento do ícone", () => {
    expect(
      parseBattleLogMessage("🔥 Queimadura: Varkoth está queimando!")
    ).toMatchObject({ kind: "effect", title: "Queimadura", element: "fire" });
    expect(
      parseBattleLogMessage("[Veneno] 🦂 Varkoth foi envenenado e ficou entorpecido!")
    ).toMatchObject({ kind: "effect", title: "Veneno" });
  });

  test("cura, sinergia, materializar e evolução têm valor próprio", () => {
    expect(
      parseBattleLogMessage("🌿 Seiva Viva: Ignis recuperou 12 de HP!")
    ).toMatchObject({ kind: "heal", title: "Seiva Viva", value: "+12" });
    expect(parseBattleLogMessage("💜 +8 de sinergia da dupla.")).toMatchObject({
      kind: "synergy",
      value: "+8",
    });
    expect(
      parseBattleLogMessage("Humberto materializou Espada Curta em Ignis!")
    ).toMatchObject({ kind: "materialize", title: "Espada Curta" });
    expect(
      parseBattleLogMessage(
        "⚡ NEX EVOLUTION! Ignis evoluiu para o Estágio 2 por 2 rounds!"
      )
    ).toMatchObject({ kind: "evolution", title: "Ignis", value: "Estágio 2" });
  });
});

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

describe("toast de aviso de batalha (27/12)", () => {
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

  test("componente mostra ícone, título curto e detalhe por tipo", async () => {
    await act(async () => {
      root.render(
        <BattleToasts
          toasts={[
            {
              id: 1,
              kind: "speed",
              title: "Ignis ataca de novo",
              detail: "Velocidade dobrada · sinergia pela metade",
              icon: <span data-icon="vel" />,
            },
            {
              id: 2,
              kind: "mana",
              title: "Mana insuficiente",
              detail: "Espada Sombria precisa 2 · você tem 1",
              icon: <span data-icon="mana" />,
            },
          ]}
        />
      );
    });
    expect(container.querySelector('[data-battle-toast="speed"]')).not.toBeNull();
    expect(container.textContent).toContain("Ignis ataca de novo");
    expect(container.querySelector('[data-battle-toast="mana"]')).not.toBeNull();
    expect(container.textContent).toContain("Mana insuficiente");
  });

  test("tocar num card sem mana avisa em toast na arena", async () => {
    const { default: BattleArena } = await import(
      "../../pages/BattleArena/index"
    );
    const player = new Player(
      props("Humberto", "Ignis", ["Espada Sombria", "Espada Curta"])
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
    const deckButton = container.querySelector<HTMLButtonElement>(
      'button[aria-label^="Abrir deck"]'
    );
    await act(async () => deckButton!.click());
    // Round 1 = 1 mana; Espada Sombria costs 2.
    const card = container.querySelector<HTMLButtonElement>(
      'button[data-card-name="Espada Sombria"]'
    );
    expect(card).not.toBeNull();
    await act(async () => card!.click());
    const toast = container.querySelector('[data-battle-toast="mana"]');
    expect(toast).not.toBeNull();
    expect(toast!.textContent).toContain("Mana insuficiente");
    expect(toast!.textContent).toContain("precisa 2");
  });
});
