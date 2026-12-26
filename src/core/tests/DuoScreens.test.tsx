import React, { act } from "react";
import { createRoot } from "react-dom/client";
import {
  AlchemistScreen,
  DuoAccess,
  NexianScreen,
} from "../../pages/Dashboard/components/DuoScreens";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { emptyEconomy } from "../services/Economy";
import { emptyAttributeTraining } from "../services/AttributeTraining";
import { starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Telas gêmeas da dupla (Humberto, 25/12): principal com as
 * duas entradas; alquimista com Relíquias/Forja/Pontos; nexian
 * com Habilidades/Treinamento/Progresso.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makePlayer(): Player {
  return new Player({
    id: "1",
    name: "Humberto",
    nexianSquad: [new Nexian(Nexians[0])],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [],
    cardsAcquired: starterCards,
    humanGender: "male",
    humanStats: { accuracy: 1, resistance: 0, critical: 0, unspent: 2 },
    economy: emptyEconomy(0),
  });
}

async function render(node: React.ReactNode): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<>{node}</>);
  });
  return host;
}

async function click(host: HTMLElement, label: string) {
  const button = [...host.querySelectorAll("button")].find((candidate) =>
    candidate.textContent?.includes(label)
  );
  expect(button).toBeTruthy();
  await act(async () => {
    (button as HTMLButtonElement).click();
  });
}

describe("telas da dupla", () => {
  test("principal oferece as duas entradas, sem distribuir pontos", async () => {
    const opened: string[] = [];
    let training = 0;
    const host = await render(
      <DuoAccess
        player={makePlayer()}
        onOpen={(s) => opened.push(s)}
        onTraining={() => { training += 1; }}
      />
    );
    // Treino por ultimo no menu direito (Humberto, 25/12).
    const buttons = [...host.querySelectorAll("button")];
    expect(buttons[buttons.length - 1].textContent).toContain("TREINO");
    await click(host, "TREINO");
    expect(training).toBe(1);
    expect(host.textContent).toContain("Alquimista");
    expect(host.textContent).toContain("Relíquias · Forja · Decks · Pontos");
    expect(host.textContent).toContain(Nexians[0].name);
    expect(host.textContent).not.toContain("Distribua os pontos");
    await click(host, "Alquimista");
    expect(opened).toEqual(["alchemist"]);
  });

  test("alquimista: pontos funcionam, relíquias e forja honestas", async () => {
    const player = makePlayer();
    let saved = 0;
    let switched = 0;
    const host = await render(
      <AlchemistScreen
        player={player}
        createPlayer={() => { saved += 1; }}
        onBack={() => undefined}
        onSwitch={() => { switched += 1; }}
      />
    );
    // Botao ao lado do Voltar troca direto para o nexian (Humberto, 25/12).
    await click(host, `${Nexians[0].name} ›`);
    expect(switched).toBe(1);
    expect(host.textContent).toContain("Pontos do Alquimista");
    expect(host.textContent).toContain("2 ponto(s) para distribuir");
    const add = host.querySelector(
      '[aria-label="Distribuir 1 ponto do humano em Precisão"]'
    ) as HTMLButtonElement;
    await act(async () => { add.click(); });
    expect(player.humanStats.accuracy).toBe(2);
    expect(player.humanStats.unspent).toBe(1);
    expect(saved).toBe(1);

    await click(host, "Relíquias");
    // Fase 5.6: slots Manopla/Martelo/Orbe, coleção vazia honesta
    // (drop só na história; DEV desligado neste jogador).
    expect(host.textContent).toContain("Manopla");
    expect(host.textContent).toContain("Martelo");
    expect(host.textContent).toContain("Orbe");
    expect(host.textContent).toContain("Nenhuma relíquia ainda");

    await click(host, "Forja");
    expect(host.textContent).toContain("Aprimore um card");
    expect(host.textContent).toContain("Aprimorar");
    expect(host.textContent).not.toContain("Melhore um card");
    // Explicação longa fora da tela: só abre no "?" (25/12).
    expect(host.textContent).not.toContain("faixa garantida");
    const help = host.querySelector(
      '[aria-label="Como funciona a forja"]'
    ) as HTMLButtonElement;
    await act(async () => { help.click(); });
    expect(host.textContent).toContain("faixa garantida");
    // Forja simples (25/12): "% aprimorado" sob a barra, detalhes
    // base -> agora, sem info embaixo do card nem em volta do botao.
    expect(host.textContent).toContain("0% aprimorado");
    expect(host.textContent).not.toContain("Em 100%");
    expect(host.textContent).not.toContain("Ganho:");
    expect(host.textContent).not.toContain("toque para ampliar");
    expect(host.textContent).not.toContain("Capacidade");
    expect(host.textContent).toContain("Custo:");

    // Mesmo popup de filtros do deck/inventário (25/12): botão
    // ao lado da busca, filtros fora da tela até abrir.
    expect(host.textContent).not.toContain("Custo de mana");
    const openFilters = host.querySelector(
      '[aria-label="Abrir filtros"]'
    ) as HTMLButtonElement;
    expect(openFilters).toBeTruthy();
    await act(async () => { openFilters.click(); });
    expect(document.body.querySelector('[role="dialog"]')).toBeTruthy();
    expect(document.body.textContent).toContain("Custo de mana");
    // Lendária: nenhum card inicial é lendário, lista esvazia.
    const legendary = [...document.body.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Lendária"
    ) as HTMLButtonElement;
    await act(async () => { legendary.click(); });
    const done = [...document.body.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Pronto"
    ) as HTMLButtonElement;
    await act(async () => { done.click(); });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(host.textContent).toContain("Nenhum card encontrado");
    expect(
      host.querySelector('[aria-label="Abrir filtros, 1 ativo"]')
    ).toBeTruthy();
    // Limpar volta a lista.
    const reopen = host.querySelector(
      '[aria-label="Abrir filtros, 1 ativo"]'
    ) as HTMLButtonElement;
    await act(async () => { reopen.click(); });
    const clear = [...document.body.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Limpar filtros"
    ) as HTMLButtonElement;
    await act(async () => { clear.click(); });
    const doneAgain = [...document.body.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Pronto"
    ) as HTMLButtonElement;
    await act(async () => { doneAgain.click(); });
    expect(host.textContent).not.toContain("Nenhum card encontrado");
    expect(host.querySelector('[aria-label="Abrir filtros"]')).toBeTruthy();

    await click(host, "Decks");
    expect(host.textContent).toContain("Montagem de Deck");
    expect(host.textContent).toContain("Deck Iniciante");
    expect(host.textContent).toContain("Deck 2");
    expect(host.textContent).toContain("Deck 3");
  });

  test("nexian: habilidades, treinamento e progresso", async () => {
    let switched = 0;
    const host = await render(
      <NexianScreen
        player={makePlayer()}
        createPlayer={() => undefined}
        onBack={() => undefined}
        onSwitch={() => { switched += 1; }}
      />
    );
    await click(host, "Alquimista ›");
    expect(switched).toBe(1);
    expect(host.textContent).toContain("Habilidades");
    expect(host.textContent).toContain(Nexians[0].skills[0].name);

    await click(host, "Treinamento");
    expect(host.textContent).toContain("ATK Elemental");
    expect(host.querySelectorAll("[data-stat-icon]")).toHaveLength(8);
    expect(host.querySelectorAll("[data-celebration]")).toHaveLength(0);
    expect(host.textContent).toContain("Cristal de Vigor");
    expect(host.textContent).toContain("Cadeados 0/1");
    expect(host.textContent).not.toContain("Próximo break");

    await click(host, "Progresso");
    expect(host.textContent).toContain("Experiência");
    expect(host.textContent).toContain("Estágio atual");
  });

  test("pilha aos 80% celebra com selo, mesmo trancada", async () => {
    const player = makePlayer();
    const training = emptyAttributeTraining();
    training.bonus.vel = 5; // teto 6: 83%
    training.locked = ["vel"];
    player.activeNexian.setTraining(training);
    const host = await render(
      <NexianScreen
        player={player}
        createPlayer={() => undefined}
        onBack={() => undefined}
        onSwitch={() => undefined}
      />
    );
    await click(host, "Treinamento");
    const celebrating = host.querySelectorAll("[data-celebration]");
    expect(celebrating).toHaveLength(1);
    expect(celebrating[0].getAttribute("data-celebration")).toBe("vel");
    expect(host.textContent).toContain("80%");
    expect(host.textContent).not.toContain("Celebração sem proteção");
    // Origem da pilha: só Nexian e Treino, sem quanto vem do alquimista
    // (o player de teste tem +1 de precisão do alquimista).
    expect(host.textContent).toContain("Treino +5");
    expect(host.textContent).not.toContain("Alquimista +");
  });
});
