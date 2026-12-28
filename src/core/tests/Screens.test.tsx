import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { PlayerContext } from "../../contexts/PlayerContext";
import { Nexians } from "../../data/NexiansData";
import { ALL_CARDS } from "../../data/NexianCards";

// Home/training/collection screens (Humberto, 23/12): back button on
// opponent choice, honest home without dead modes, easy deck building.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// react-router needs TextEncoder, absent in this jest environment.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { TextEncoder, TextDecoder } = require("util");
Object.assign(globalThis, { TextEncoder, TextDecoder });

function makePlayer(): Player {
  const data = Nexians[0];
  const cards = ALL_CARDS.slice(0, 20);
  const props: PlayerProps = {
    id: "teste",
    name: "Berto",
    mana: 1,
    nexianSquad: [new Nexian(data)],
    nexiansAcquired: [data],
    cardsAcquired: cards,
    deckBattle: cards.slice(0, 5),
    bag: [{ name: "material", quantity: 3 }],
    battleWins: 7,
    humanLevel: 0,
  };
  return new Player(props);
}

describe("telas principais", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    // Última aba lembrada (28/12) não vaza entre testes.
    window.localStorage.removeItem("nexus-last-tab");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function renderWithPlayer(node: React.ReactNode, player: Player) {
    const { MemoryRouter } = await import("react-router-dom");
    await act(async () => {
      root.render(
        <MemoryRouter>
          <PlayerContext.Provider
            value={{
              player,
              setPlayer: () => undefined,
              getPlayer: () => player,
              createPlayer: () => undefined,
            }}
          >
            {node}
          </PlayerContext.Provider>
        </MemoryRouter>
      );
    });
  }

  const clickByText = async (text: string) => {
    const el = [...container.querySelectorAll("button, a")].find((b) =>
      b.textContent?.includes(text)
    );
    expect(el).toBeTruthy();
    await act(async () => {
      el!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
  };

  test("tela principal honesta: sem modos mortos, progresso real", async () => {
    const { default: Dashboard } = await import("../../pages/Dashboard");
    await renderWithPlayer(<Dashboard />, makePlayer());
    const text = container.textContent ?? "";
    expect(text).not.toContain("CONQUISTAS");
    expect(text).not.toContain("CONFIGURAÇÕES");
    expect(text).not.toContain("MODO HISTÓRIA");
    expect(text).not.toContain("BATALHA PVP");
    expect(text).not.toContain("65%");
    // Menu do início só com Batalha (28/12); centro sem nome/stats.
    expect(text).toContain("BATALHA");
    expect(text).toContain("Pontos: 0");
    expect(text).not.toContain("ATK F");
    expect(text).not.toContain("MONTAR DECK");
    // Slim game header (24/12): only the user and the balances.
    // Progress and audio settings moved to the user page.
    expect(text).not.toContain("NEXUS ARENA");
    expect(text).not.toContain("SEU PROGRESSO");
    expect(text).toContain("Berto");
    expect(text).not.toContain("Vitórias");
    expect(text).toContain("Joias");
    expect(text).toContain("Moedas");
    expect(text).toContain("Energia");
    expect(container.querySelector('button[aria-label="Desligar o som"]')).toBeFalsy();
    expect(container.querySelector('button[aria-label="Desligar a música"]')).toBeFalsy();
    const userLink = container.querySelector('a[href="/usuario"]');
    expect(userLink).toBeTruthy();
    expect(userLink!.textContent).toContain("Berto");
  });

  test("página do usuário: progresso completo e som/música", async () => {
    const { default: UserPage } = await import("../../pages/UserPage");
    await renderWithPlayer(<UserPage />, makePlayer());
    const text = container.textContent ?? "";
    expect(text).toContain("Berto");
    expect(text).toContain("Seu progresso");
    expect(text).toContain("Vitórias");
    expect(text).toContain("7");
    expect(text).toContain("Deck Iniciante · 5/14 cartas");
    expect(text).toContain("Seus decks");
    expect(text).toContain("Pontos do humano");
    expect(text).toContain("Configurações");
    expect(container.querySelector('button[aria-label="Desligar o som"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="Desligar a música"]')).toBeTruthy();
    const back = [...container.querySelectorAll("a")].find((a) =>
      a.textContent?.includes("Voltar")
    );
    expect(back).toBeTruthy();
    expect(back!.getAttribute("href")).toBe("/");
  });

  test("início/inventário: biblioteca com filtros e deck no alquimista", async () => {
    const { default: Dashboard } = await import("../../pages/Dashboard");
    await renderWithPlayer(<Dashboard />, makePlayer());
    // Rail fixo (Humberto, 28/12): quatro áreas, sempre iguais;
    // Batalha saiu do rail e mora no menu do início.
    const nav = container.querySelector('nav[aria-label="Áreas do jogo"]')!;
    for (const label of ["INÍCIO", "ALQUIMISTA", "NEXIAN", "INVENTÁRIO"]) {
      expect(nav.textContent).toContain(label);
    }
    expect(nav.textContent).not.toContain("BATALHA");
    expect(nav.textContent).not.toContain("BIBLIOTECA");
    expect(nav.textContent).not.toContain("CARTAS");

    await clickByText("INVENTÁRIO");
    expect(container.textContent).toContain("TODOS OS CARDS");
    expect(container.textContent).toContain("Não obtido");
    // Filtros por ícone no topo do centro (28/12) + popup de
    // posse/custo/ordem atrás do botão ao lado da busca.
    expect(container.textContent).not.toContain("Posse");
    const filterButton = container.querySelector(
      'button[aria-label="Abrir filtros"]'
    ) as HTMLButtonElement;
    expect(filterButton).toBeTruthy();
    await act(async () => { filterButton.click(); });
    // Popup vai para o body (portal), fora do menu lateral.
    expect(document.body.textContent).toContain("Posse");
    expect(document.body.textContent).toContain("Raridade");
    const closeFilters = document.body.querySelector(
      'button[aria-label="Fechar filtros"]'
    ) as HTMLButtonElement;
    await act(async () => { closeFilters.click(); });
    expect(document.body.textContent).not.toContain("Posse");

    // Search narrows the grid to the target card.
    const search = container.querySelector<HTMLInputElement>(
      'input[aria-label="Buscar carta pelo nome"]'
    )!;
    const target = ALL_CARDS[10];
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value"
      )!.set!;
      setter.call(search, target.name);
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.textContent).toContain(target.name);
    expect(container.textContent).toContain("TODOS OS CARDS (1)");

    // Deck building lives in the alchemist screen (rail).
    await clickByText("ALQUIMISTA");
    await clickByText("Decks");
    expect(container.textContent).toContain("Montagem de Deck");
    expect(container.textContent).toContain("Deck Iniciante");
    expect(
      container.querySelector('[aria-label="Montar Deck Iniciante, 5 de 14 cards"]')
    ).toBeTruthy();
    expect(container.textContent).toContain("Deck 2");
    expect(container.textContent).toContain("Deck 3");
  });

  test("escolher oponente tem botão voltar para a tela principal", async () => {
    const { default: TrainingBattle } = await import("../../pages/TrainingBattle");
    await renderWithPlayer(<TrainingBattle />, makePlayer());
    const back = [...container.querySelectorAll("a")].find((a) =>
      a.textContent?.includes("Voltar")
    );
    expect(back).toBeTruthy();
    expect(back!.getAttribute("href")).toBe("/");
    // Opponent choice also carries the game header (battle does not).
    expect(container.textContent).toContain("Berto");
    expect(container.textContent).toContain("Moedas");
    expect(container.textContent).not.toContain("MODO TREINO - SIMULAÇÃO DE BATALHA");
    // Protagonist choice (25/12): details start closed on both sides.
    const detailButtons = [...container.querySelectorAll("button")].filter(
      (b) => b.textContent?.includes("Detalhes")
    );
    expect(detailButtons).toHaveLength(2);
    expect(container.textContent).not.toContain("HABILIDADES");
    await act(async () => {
      detailButtons[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(container.textContent).toContain("HABILIDADES");
    expect(container.textContent).toContain("Ocultar detalhes");
    // Opponent navigation is lateral and changes the counter.
    const next = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Próximo oponente"]'
    )!;
    expect(next).toBeTruthy();
    expect(container.textContent).toContain(`1 / ${Nexians.length - 1}`);
    await act(async () => {
      next.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(container.textContent).toContain(`2 / ${Nexians.length - 1}`);
    const opponentDetails = [...container.querySelectorAll("button")].filter(
      (b) => b.textContent?.includes("Detalhes")
    );
    await act(async () => {
      opponentDetails[0].dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(container.textContent).toContain("DIFICULDADE:");
  });

  test("navegação fixa: rail, breadcrumb, atalho e última aba lembrada", async () => {
    const { default: Dashboard } = await import("../../pages/Dashboard");
    await renderWithPlayer(<Dashboard />, makePlayer());

    const nav = container.querySelector('nav[aria-label="Áreas do jogo"]')!;
    const pressed = () =>
      [...nav.querySelectorAll("button")].find(
        (b) => b.getAttribute("aria-pressed") === "true"
      )?.textContent;
    expect(pressed()).toContain("INÍCIO");
    const crumbs = () =>
      container.querySelector('nav[aria-label="Onde você está"]')?.textContent;
    expect(crumbs()).toContain("Início");

    // Rail leva ao alquimista e o breadcrumb acompanha a seção.
    await clickByText("ALQUIMISTA");
    expect(pressed()).toContain("ALQUIMISTA");
    expect(crumbs()).toContain("Alquimista");
    expect(crumbs()).toContain("Relíquias");
    await clickByText("Forja");
    expect(crumbs()).toContain("Forja");

    // Atalho 3 abre o nexian, 4 o inventário (Batalha fora do rail).
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "3" }));
    });
    expect(pressed()).toContain("NEXIAN");
    expect(crumbs()).toContain("Habilidades");
    // Menu direito sem voltar/trocar (28/12).
    expect(container.textContent).not.toContain("‹ Voltar");
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "4" }));
    });
    expect(pressed()).toContain("INVENTÁRIO");
    expect(crumbs()).toContain("Inventário");

    // Última aba lembrada: remontar abre onde o jogador saiu.
    await act(async () => root.unmount());
    root = createRoot(container);
    await renderWithPlayer(<Dashboard />, makePlayer());
    const navAgain = container.querySelector('nav[aria-label="Áreas do jogo"]')!;
    const pressedAgain = [...navAgain.querySelectorAll("button")].find(
      (b) => b.getAttribute("aria-pressed") === "true"
    )?.textContent;
    expect(pressedAgain).toContain("INVENTÁRIO");
  });
});
