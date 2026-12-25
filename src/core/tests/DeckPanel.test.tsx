import React, { act } from "react";
import { createRoot } from "react-dom/client";
import DeckPanel from "../../pages/Dashboard/components/DuoScreens/DeckPanel";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { emptyEconomy } from "../services/Economy";
import { starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Montagem de deck refinada (Humberto, 25/12): seletor compacto
 * com Usar só no selecionado, placas com esfera de mana (sem
 * "1 mana" escrito), três botões sob o card e desmontar atrás
 * de aviso com "?" explicando. Filtros atrás de botão ao lado
 * da busca, popup fora da tela até abrir (25/12).
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makePlayer(): Player {
  const elmo = starterCards.find((c) => c.name === "Elmo de Ferro")!;
  return new Player({
    id: "1",
    name: "Humberto",
    nexianSquad: [new Nexian(Nexians[0])],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [],
    // Uma cópia sobrando do Elmo para desmontar.
    cardsAcquired: [...starterCards, elmo],
    humanGender: "male",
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

const byLabel = (host: HTMLElement, label: string) =>
  host.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement | null;

describe("montagem de deck refinada", () => {
  test("Usar só no selecionado, esfera de mana, desmontar com aviso", async () => {
    const player = makePlayer();
    let saved = 0;
    const host = await render(
      <DeckPanel player={player} createPlayer={() => { saved += 1; }} />
    );

    // Explicação longa fora da tela, atrás do "?".
    expect(host.textContent).not.toContain("Edite um sem desfazer o outro. Toque");
    expect(byLabel(host, "Como funciona a montagem de deck")).toBeTruthy();

    // Deck iniciante selecionado e em batalha: nenhum Usar.
    expect(host.textContent).not.toContain("Usar");
    expect(host.textContent).toContain("Em batalha");

    // Placas sem "1 mana" escrito: esfera com número.
    expect(host.textContent).not.toContain("1 mana");
    expect(host.querySelector('[aria-label="1 de mana"]')).toBeTruthy();

    // Selecionar o Deck 2 faz o Usar aparecer só nele.
    const deck2 = [...host.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Deck 2")
    ) as HTMLButtonElement;
    await act(async () => { deck2.click(); });
    const usar = [...host.querySelectorAll("button")].filter((b) =>
      b.textContent?.trim() === "Usar"
    );
    expect(usar).toHaveLength(1);

    // Desmontar: ícone abre aviso com "?" explicando.
    const dismantle = byLabel(
      host,
      "Desmontar uma cópia sobrando de Elmo de Ferro"
    );
    expect(dismantle).toBeTruthy();
    expect(dismantle!.disabled).toBe(false);
    await act(async () => { dismantle!.click(); });
    expect(host.textContent).toContain("Deseja realmente desmontar esse card?");
    const help = byLabel(host, "O que é desmontar");
    expect(help).toBeTruthy();
    await act(async () => { help!.click(); });
    expect(host.textContent).toContain("material de forja");

    const before = player.cardsAcquired.filter(
      (c) => c.name === "Elmo de Ferro"
    ).length;
    const confirm = [...host.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Desmontar"
    ) as HTMLButtonElement;
    await act(async () => { confirm.click(); });
    expect(
      player.cardsAcquired.filter((c) => c.name === "Elmo de Ferro").length
    ).toBe(before - 1);
    expect(host.textContent).toContain("Elmo de Ferro desmontada");
    expect(saved).toBeGreaterThan(0);
  });

  test("filtros no popup ao lado da busca, fora da tela até abrir", async () => {
    const player = makePlayer();
    const host = await render(
      <DeckPanel player={player} createPlayer={() => {}} />
    );

    // Filtros fora da tela: só o botão ao lado da busca.
    expect(host.textContent).not.toContain("Custo de mana");
    const open = byLabel(host, "Abrir filtros");
    expect(open).toBeTruthy();
    expect(open!.textContent).toContain("Filtros");

    await act(async () => { open!.click(); });
    // Popup vai para o body (portal), fora de qualquer menu lateral.
    expect(document.body.querySelector('[role="dialog"]')).toBeTruthy();
    expect(document.body.textContent).toContain("Custo de mana");

    // Lendária: nenhum card inicial é lendário, grade esvazia.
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
    // Botão mostra quantos filtros estão ativos.
    expect(byLabel(host, "Abrir filtros, 1 ativo")).toBeTruthy();

    // Limpar volta tudo.
    await act(async () => { byLabel(host, "Abrir filtros, 1 ativo")!.click(); });
    const clear = [...document.body.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Limpar filtros"
    ) as HTMLButtonElement;
    await act(async () => { clear.click(); });
    const doneAgain = [...document.body.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Pronto"
    ) as HTMLButtonElement;
    await act(async () => { doneAgain.click(); });
    expect(host.textContent).not.toContain("Nenhum card encontrado");
    expect(byLabel(host, "Abrir filtros")).toBeTruthy();
  });
});
