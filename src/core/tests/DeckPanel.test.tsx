import React, { act } from "react";
import { createRoot } from "react-dom/client";
import DeckPanel from "../../pages/Dashboard/components/DuoScreens/DeckPanel";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { emptyEconomy } from "../services/Economy";
import { starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Aba Decks redesenhada (Humberto, 27/12 noite): três boxes do
 * mesmo tamanho com total, tipos e mana; clicar abre o
 * selecionador de baixo (aberto escolhendo e tirando a
 * seleção) e o de cima em cards, tipos com ícones e salvar
 * fechando os dois. Filtros só com
 * ícones e slot vazio com limpar filtros; desmontar atrás do
 * aviso de sempre.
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
const byText = (host: HTMLElement, text: string) =>
  [...host.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === text
  ) as HTMLButtonElement | undefined;

describe("aba decks redesenhada", () => {
  test("três boxes com total, tipos e mana; Usar fora do de batalha", async () => {
    const player = makePlayer();
    const host = await render(
      <DeckPanel player={player} createPlayer={() => {}} />
    );

    expect(host.textContent).not.toContain("Toque num deck para\n          montar:");
    expect(byLabel(host, "Como funciona a montagem de deck")).toBeTruthy();

    // Três boxes, iniciante cheio e em batalha, outros vazios.
    const boxes = [...host.querySelectorAll('[aria-label^="Montar "]')];
    expect(boxes).toHaveLength(3);
    expect(host.textContent).toContain("Em batalha");
    // Tipos e mana com ícone + número no box do iniciante.
    expect(host.querySelector('[title^="Elmo:"]')).toBeTruthy();
    expect(host.querySelector('[title*="de mana"]')).toBeTruthy();
    // Gasto de mana igual aos tipos: grade fixa 5x2 por box
    // (custos 1 a 9 + HP), cristal com o gasto dentro e a
    // quantidade embaixo, zero apagado (Humberto, 28/12).
    const manaGrids = host.querySelectorAll("[data-deck-mana-grid]");
    expect(manaGrids).toHaveLength(3);
    for (const grid of manaGrids) {
      expect(grid.children).toHaveLength(10);
    }
    expect(
      manaGrids[0].querySelector('[title="0 card(s) de 9 de mana"]')
    ).toBeTruthy();
    expect(
      manaGrids[0].querySelector('[title*="biológico(s), pagam HP"]')
    ).toBeTruthy();
    // Deck vazio mostra a grade zerada, sem caixa de texto.
    expect(manaGrids[1].textContent).not.toContain("Sem cards aqui");

    // Usar só nos decks que não estão em batalha.
    const usar = [...host.querySelectorAll("button")].filter(
      (b) => b.textContent?.trim() === "Usar"
    );
    expect(usar).toHaveLength(2);
    await act(async () => {
      byLabel(host, "Usar Deck 2 em batalha")!.click();
    });
    expect(player.activeDeckId).toBe("deck-2");
    expect(host.textContent).toContain("Deck 2 agora é o deck de batalha.");
  });

  test("clicar abre os dois mostradores; escolher sobe em card, tirar é embaixo, salvar fecha", async () => {
    const player = makePlayer();
    let saved = 0;
    const host = await render(
      <DeckPanel
        player={player}
        createPlayer={() => {
          saved += 1;
        }}
      />
    );

    await act(async () => {
      byLabel(host, "Montar Deck 2, 0 de 14 cards")!.click();
    });
    // Cima vazio (tipos com ícones) + baixo aberto com cards.
    expect(host.querySelector("[data-deck-top-strip]")).toBeTruthy();
    expect(host.textContent).toContain("Sem cards aqui — escolha embaixo");
    expect(host.querySelector("[data-card-showcase]")).toBeTruthy();
    expect(byLabel(host, "Pôr Espada Curta no deck")).toBeTruthy();
    expect(host.querySelector("[data-deck-top-types]")).toBeTruthy();

    // Escolher sobe para o de cima e o de baixo continua aberto.
    await act(async () => {
      byLabel(host, "Pôr Espada Curta no deck")!.click();
    });
    expect(host.querySelector("[data-card-showcase]")).toBeTruthy();
    expect(byLabel(host, "Ver Espada Curta ampliada")).toBeTruthy();
    expect(host.textContent).toContain("1/1 no deck");

    await act(async () => {
      byLabel(host, "Pôr Elmo de Ferro no deck")!.click();
    });
    expect(byLabel(host, "Ver Elmo de Ferro ampliada")).toBeTruthy();

    // Em cima não tem remover: tirar a seleção é no de baixo.
    expect(
      byLabel(host, "Remover uma cópia de Espada Curta do deck")
    ).toBeNull();
    await act(async () => {
      byLabel(host, "Tirar uma cópia de Espada Curta do deck")!.click();
    });
    expect(byLabel(host, "Ver Espada Curta ampliada")).toBeNull();

    // Salvar fecha os dois e grava o deck.
    await act(async () => {
      byText(host, "Salvar deck")!.click();
    });
    expect(host.querySelector("[data-deck-top-strip]")).toBeNull();
    expect(host.querySelector("[data-card-showcase]")).toBeNull();
    expect(player.decks.find((d) => d.id === "deck-2")!.cards).toEqual([
      "Elmo de Ferro",
    ]);
    expect(host.textContent).toContain("Deck 2 salvo com 1 carta(s).");
    expect(saved).toBeGreaterThan(0);
  });

  test("fechar com mudança pede decisão; filtro vazio limpa", async () => {
    const player = makePlayer();
    const host = await render(
      <DeckPanel player={player} createPlayer={() => {}} />
    );
    await act(async () => {
      byLabel(host, "Montar Deck 3, 0 de 14 cards")!.click();
    });
    await act(async () => {
      byLabel(host, "Pôr Espada Curta no deck")!.click();
    });
    await act(async () => {
      byLabel(host, "Fechar montagem sem salvar")!.click();
    });
    expect(host.textContent).toContain("Sair sem salvar?");
    await act(async () => {
      byText(host, "Continuar montando")!.click();
    });
    expect(host.querySelector("[data-card-showcase]")).toBeTruthy();

    // Filtro lendária: nenhum inicial é lendário, slot avisa.
    await act(async () => {
      byLabel(host, "Filtrar: Lendária")!.click();
    });
    expect(host.querySelector("[data-empty-card-slot]")).toBeTruthy();
    expect(host.textContent).toContain("Filtro aplicado");
    await act(async () => {
      byText(host, "Limpar filtros")!.click();
    });
    // Espada já estava selecionada: o rótulo vira tirar.
    expect(byLabel(host, "Tirar Espada Curta do deck")).toBeTruthy();
  });

  test("desmontar cópia sobrando atrás do aviso", async () => {
    const player = makePlayer();
    const host = await render(
      <DeckPanel player={player} createPlayer={() => {}} />
    );
    await act(async () => {
      byLabel(host, "Montar Deck 2, 0 de 14 cards")!.click();
    });
    const dismantle = byLabel(
      host,
      "Desmontar uma cópia sobrando de Elmo de Ferro"
    );
    expect(dismantle).toBeTruthy();
    await act(async () => {
      dismantle!.click();
    });
    expect(host.textContent).toContain("Deseja realmente desmontar esse card?");
    const help = byLabel(host, "O que é desmontar");
    expect(help).toBeTruthy();
    await act(async () => {
      help!.click();
    });
    expect(host.textContent).toContain("material de forja");
    const before = player.cardsAcquired.filter(
      (c) => c.name === "Elmo de Ferro"
    ).length;
    await act(async () => {
      byText(host, "Desmontar")!.click();
    });
    expect(
      player.cardsAcquired.filter((c) => c.name === "Elmo de Ferro").length
    ).toBe(before - 1);
    expect(host.textContent).toContain("Elmo de Ferro desmontada");
  });

  test("mobile: clique põe, clique no selecionado tira; detalhe só pressionando", async () => {
    const player = makePlayer();
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes("pointer: coarse"),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    try {
      const host = await render(
        <DeckPanel player={player} createPlayer={() => {}} />
      );
      await act(async () => {
        byLabel(host, "Montar Deck 2, 0 de 14 cards")!.click();
      });
      // Clique seleciona direto, sem detalhe no caminho.
      await act(async () => {
        byLabel(host, "Pôr Espada Curta no deck")!.click();
      });
      expect(host.querySelector("[data-card-press-preview]")).toBeNull();
      expect(host.textContent).toContain("1/1 no deck");
      expect(byLabel(host, "Ver Espada Curta ampliada")).toBeTruthy();
      // Clique no já selecionado tira do deck.
      await act(async () => {
        byLabel(host, "Tirar Espada Curta do deck")!.click();
      });
      expect(host.textContent).toContain("0/1 no deck");
      expect(byLabel(host, "Ver Espada Curta ampliada")).toBeNull();

      // Pressionar: detalhe aparece; soltar fecha e o clique
      // do soltar não seleciona.
      const pick = byLabel(host, "Pôr Espada Curta no deck")!;
      await act(async () => {
        pick.dispatchEvent(
          new Event("pointerdown", { bubbles: true })
        );
        await new Promise((resolve) => setTimeout(resolve, 420));
      });
      expect(host.querySelector("[data-card-press-preview]")).toBeTruthy();
      await act(async () => {
        window.dispatchEvent(new Event("pointerup"));
      });
      expect(host.querySelector("[data-card-press-preview]")).toBeNull();
      await act(async () => {
        pick.click();
      });
      expect(host.textContent).toContain("0/1 no deck");
      // Clique seguinte seleciona normalmente.
      await act(async () => {
        pick.click();
      });
      expect(host.textContent).toContain("1/1 no deck");
    } finally {
      window.matchMedia = original;
    }
  });
});
