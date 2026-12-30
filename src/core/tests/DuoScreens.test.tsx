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
import NexianPanel from "../../pages/Dashboard/components/NexianPanel";

/**
 * Telas gêmeas da dupla (Humberto, 25/12): principal com as
 * duas entradas; alquimista com Relíquias/Forja/Decks; nexian
 * com Habilidades/Treinar/Progresso.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makePlayer(extra: Record<string, unknown> = {}): Player {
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
    humanStats: { hpMax: 0, physicalAtk: 0, elementalAtk: 0, def: 0, vel: 0, resistance: 0, critical: 0, accuracy: 1, unspent: 2 },
    economy: emptyEconomy(0),
    ...extra,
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

async function clickMenu(host: HTMLElement, label: string) {
  // Menu lateral sem descrição (Humberto, 28/12): o botão é só o
  // nome -- "Treinar" também existe dentro das habilidades.
  const button = [...host.querySelectorAll("nav button")].find(
    (candidate) => candidate.textContent?.trim() === label
  );
  expect(button).toBeTruthy();
  await act(async () => {
    (button as HTMLButtonElement).click();
  });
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
  beforeEach(() => {
    // Desktop por padrão: hover existe; o teste mobile troca.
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

  test("menu do início com História e Batalha, sem entradas da dupla", async () => {
    let training = 0;
    let story = 0;
    const host = await render(
      <DuoAccess
        player={makePlayer()}
        onTraining={() => { training += 1; }}
        onStory={() => { story += 1; }}
      />
    );
    // História (Fase 11) + Batalha no menu direito do início.
    const buttons = [...host.querySelectorAll("button")];
    expect(buttons).toHaveLength(2);
    expect(buttons[0].textContent).toContain("HISTÓRIA");
    expect(buttons[1].textContent).toContain("BATALHA");
    await click(host, "HISTÓRIA");
    expect(story).toBe(1);
    await click(host, "BATALHA");
    expect(training).toBe(1);
    expect(host.textContent).not.toContain("Relíquias · Forja · Decks");
    expect(host.textContent).not.toContain("Distribua os pontos");
  });

  test("alquimista sem pontos: relíquias e forja honestas", async () => {
    const player = makePlayer({
      economy: {
        ...emptyEconomy(0),
        coins: 500,
        materials: {
          "metal-common": 9,
          "scroll-weapon-common": 1,
          "scroll-armor-legendary": 1,
          "scroll-biological-armor-element": 1,
          "scroll-two-handed-weapon-rare": 1,
          "scroll-biological-shield-hybrid": 1,
        },
      },
    });
    let saved = 0;
    const host = await render(
      <AlchemistScreen
        player={player}
        createPlayer={() => { saved += 1; }}
      />
    );
    // Menu direito sem voltar/trocar (Humberto, 28/12).
    expect(host.textContent).not.toContain("‹ Voltar");
    // Pontos saíram do alquimista (28/12): menu é Relíquias/Forja/Decks.
    expect(host.textContent).not.toContain("Pontos do Alquimista");
    expect(host.textContent).toContain("Selecionar Manopla");
    expect(saved).toBe(0);

    await click(host, "Relíquias");
    // 28/12: três slots redondos Manopla/Martelo/Orbe, cada um
    // o próprio selecionador; sem lista de coleção embaixo.
    expect(host.textContent).toContain("Selecionar Manopla");
    expect(host.textContent).toContain("Selecionar Martelo");
    expect(host.textContent).toContain("Selecionar Orbe");
    expect(host.textContent).not.toContain("Coleção de relíquias");

    await click(host, "Forja");
    expect(host.textContent).toContain("Aprimore, construa e funda");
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
    expect(host.textContent).toContain("Custo");
    // Fontes na horizontal sob as acoes e card a direita (26/12).
    expect(host.textContent).toContain("Deck 1");
    expect(host.textContent).toContain("Cards");
    // Deck ativo no Aprimorar (28/12): ícone pequeno no botão
    // da fonte do deck de batalha, nome no aria-label.
    expect(host.querySelector('[data-active-deck-icon="starter"]')).toBeTruthy();
    expect(
      host.querySelector('[aria-label="Deck 1, deck ativo em batalha"]')
    ).toBeTruthy();

    // Forja redesenhada (Humberto, 26/12): tres acoes sob o
    // subtitulo, sem busca nem filtros; deck/todos abre a lista
    // e escolher fecha a lista melhorando o card escolhido.
    expect(host.textContent).toContain("Aprimorar");
    expect(host.textContent).toContain("Construir");
    expect(host.textContent).toContain("Fundir");
    expect(host.querySelector('input[type="search"]')).toBeNull();
    expect(host.querySelector('[aria-label="Abrir filtros"]')).toBeNull();
    await click(host, "Construir");
    // Criar (26/12 noite, redesenho): duas colunas, receita a
    // esquerda e escolhas a direita; sem escolher, receita vazia
    // e botão inativo.
    expect(host.textContent).toContain("Escolher receita");
    expect(host.textContent).toContain("Sem pergaminho");
    expect(host.textContent).toContain("As subclasses aparecem aqui");
    const createButton = [...host.querySelectorAll("button")].find(
      (b) => b.classList.contains("forgeButton") && b.textContent?.trim() === "Construir" && b.disabled
    ) as HTMLButtonElement;
    expect(createButton.disabled).toBe(true);
    await click(host, "Escolher receita");
    expect(host.querySelector('[aria-label="Lista de pergaminhos"]')).toBeTruthy();
    expect(host.querySelector('[aria-label="Filtro de tipo do pergaminho"]')).toBeTruthy();
    expect(host.querySelector('[aria-label="Filtro de raridade do pergaminho"]')).toBeTruthy();
    expect(host.querySelector('[aria-label="Filtro de categoria do pergaminho"]')).toBeTruthy();
    expect(host.textContent).toContain("Pergaminho de Arma Comum");
    // Mostrador de receitas (27/12): card com itens necessários,
    // não só uma linha de lista.
    expect(host.querySelector('[aria-label="Mostrador de receitas"]')).toBeTruthy();
    expect(
      host.querySelector(
        '[aria-label="Itens necessários para Pergaminho de Arma Comum"]'
      )?.textContent
    ).toContain("60 moedas");
    // Filtro por tipo: só duas mãos.
    const typeFilter = host.querySelector(
      '[aria-label="Filtro de tipo do pergaminho"]'
    ) as HTMLSelectElement;
    await act(async () => {
      typeFilter.value = "two-handed-weapon";
      typeFilter.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(host.textContent).toContain("Pergaminho de Arma de Duas Mãos Rara");
    expect(host.textContent).not.toContain("Pergaminho de Armadura Lendária");
    await click(host, "Pergaminho de Arma de Duas Mãos Rara");
    // Lista fechou, receita a esquerda com ingredientes.
    expect(host.querySelector('[aria-label="Lista de pergaminhos"]')).toBeNull();
    expect(host.querySelector('[aria-label="Receita de criação"]')?.textContent)
      .toContain("Arma de duas mãos Ataque físico");
    expect(host.querySelector('[aria-label="Receita de criação"]')?.textContent)
      .toContain("Tipo: Arma de duas mãos");
    expect(host.querySelector('[aria-label="Materiais necessários"]')?.textContent)
      .toContain("Pergaminho de Arma de Duas Mãos Rara");
    expect(host.textContent).toContain("Ataque físico");
    expect(host.textContent).toContain("Ataque elemental");
    expect(host.textContent).toContain("Híbrida");
    expect(host.textContent).toContain("duas mãos");
    expect(host.textContent).toContain("Faixa:");
    // Sem metal raro: ingrediente com X vermelho e botão inativo.
    expect(host.textContent).toContain("Aço de Drakhar");
    expect(host.textContent).toContain("faltam 3");
    expect(createButton.disabled).toBe(true);

    // Armadura lendária: subclasse com ícone, sem ataque de arma.
    await click(host, "Trocar receita");
    const typeFilter2 = host.querySelector(
      '[aria-label="Filtro de tipo do pergaminho"]'
    ) as HTMLSelectElement;
    await act(async () => {
      typeFilter2.value = "armor";
      typeFilter2.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await click(host, "Pergaminho de Armadura Lendária");
    expect(host.textContent).toContain("Elmo");
    expect(host.textContent).toContain("Peitoral");
    expect(host.textContent).toContain("Manoplas");
    expect(host.textContent).toContain("Perneiras");
    expect(host.textContent).not.toContain("Ataque físico");
    // Nome da receita muda com a subclasse (26/12 redesenho).
    await click(host, "Elmo");
    expect(host.querySelector('[aria-label="Receita de criação"]')?.textContent)
      .toContain("Armadura Elmo");
    // Manoplas escolhem físico ou elemental, nunca os dois.
    await click(host, "Manoplas");
    expect(host.textContent).toContain("Ataque elemental");

    // Biológica de elemento: material normal + Núcleo Elementar,
    // sem Fragmento Biológico; identidade e habilidade no card.
    await click(host, "Trocar receita");
    const kindFilter = host.querySelector(
      '[aria-label="Filtro de categoria do pergaminho"]'
    ) as HTMLSelectElement;
    await act(async () => {
      kindFilter.value = "element";
      kindFilter.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(host.textContent).toContain("Pergaminho Biológico de Armadura · Elemento");
    expect(host.textContent).not.toContain("Pergaminho Biológico de Escudo · Híbrida");
    await click(host, "Pergaminho Biológico de Armadura · Elemento");
    expect(host.textContent).toContain("paga 28% do HP");
    // Elemento é escolha do player: trocar muda a habilidade.
    await click(host, "Gelo");
    expect(host.textContent).toContain("25 de dano, cooldown 2, 30% de chance de ativar o efeito de Gelo");
    expect(host.textContent).not.toContain("mais forte");
    expect(host.textContent).toContain("habilidade nova em batalha");
    expect(host.textContent).toContain("Núcleo Elementar");
    expect(
      host.querySelector('[aria-label="Materiais necessários"]')?.textContent
    ).not.toContain("Fragmento Biológico");
    // Receita biológica nomeia a subclasse escolhida.
    expect(host.querySelector('[aria-label="Receita de criação"]')?.textContent)
      .toContain("Armadura Biológica Manoplas");
    expect(host.textContent).toContain("Valor para criar:");

    // Escudo biológico híbrido: só pool, fragmento + núcleo.
    await click(host, "Trocar receita");
    const kindFilter2 = host.querySelector(
      '[aria-label="Filtro de categoria do pergaminho"]'
    ) as HTMLSelectElement;
    await act(async () => {
      kindFilter2.value = "hybrid";
      kindFilter2.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const typeFilter3 = host.querySelector(
      '[aria-label="Filtro de tipo do pergaminho"]'
    ) as HTMLSelectElement;
    await act(async () => {
      typeFilter3.value = "shield";
      typeFilter3.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await click(host, "Pergaminho Biológico de Escudo · Híbrida");
    expect(host.textContent).toContain("só pool de resistência");
    // Híbrida escolhe raça e elemento nos retângulos.
    await click(host, "Thalassai");
    await click(host, "Água");
    expect(host.textContent).toContain("Cura de Água");
    expect(host.textContent).toContain("Fragmento Biológico");
    expect(host.textContent).toContain("Núcleo Elementar");
    expect(host.textContent).toContain("Metal de Escama Antiga");
    // Criar de verdade: o card surge na frente da área da receita.
    player.activeNexian.gainExp(100);
    await click(host, "Trocar receita");
    const kindFilter3 = host.querySelector(
      '[aria-label="Filtro de categoria do pergaminho"]'
    ) as HTMLSelectElement;
    await act(async () => {
      kindFilter3.value = "all";
      kindFilter3.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const typeFilter4 = host.querySelector(
      '[aria-label="Filtro de tipo do pergaminho"]'
    ) as HTMLSelectElement;
    await act(async () => {
      typeFilter4.value = "weapon";
      typeFilter4.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await click(host, "Pergaminho de Arma Comum");
    expect(
      [...host.querySelectorAll("button[data-tone]")].find((b) =>
        b.textContent?.includes("Ataque físico")
      )?.getAttribute("data-tone")
    ).toBe("physical");
    const buildButton = [...host.querySelectorAll("button")].find(
      (b) => b.classList.contains("forgeButton") && b.textContent?.trim() === "Construir" && !b.disabled
    ) as HTMLButtonElement;
    await act(async () => { buildButton.click(); });
    expect(host.textContent).toContain("nasceu na forja");
    expect(
      host
        .querySelector('[aria-label="Receita de criação"]')
        ?.querySelector('[aria-label^="Card criado "]')
    ).toBeTruthy();
    await click(host, "Fundir");
    // Fundir existe de verdade (27/12): nada de "Em breve".
    expect(host.textContent).toContain("Selecionar relíquia");
    expect(host.textContent).toContain("Fundir para alcançar outro nível");
    expect(host.querySelector('[aria-label="Como funciona a chance de fundir"]')).toBeTruthy();
    expect(host.textContent).not.toContain("Em breve");
    await click(host, "Aprimorar");
    await click(host, "Cards");
    // Mostrador compartilhado sobe como na batalha (27/12 noite):
    // busca e filtros dentro dele, mana fora da build.
    const showcase = host.querySelector("[data-card-showcase]");
    expect(showcase).toBeTruthy();
    expect(host.querySelector('input[type="search"]')).toBeTruthy();
    // Filtros só de ícones (27/12): slots sem caixa, gema de
    // raridade e biológica com raça/elemento/híbrida.
    expect(host.querySelector('[aria-label="Abrir filtros"]')).toBeNull();
    for (const id of [
      "all",
      "helmet",
      "chestplate",
      "gauntlets",
      "greaves",
      "weapon",
      "shield",
      "common",
      "rare",
      "legendary",
      "biological-all",
      "biological-people",
      "biological-element",
      "biological-hybrid",
    ]) {
      const iconFilter = showcase!.querySelector(
        `[data-card-icon-filter="${id}"]`,
      ) as HTMLButtonElement;
      expect(iconFilter).toBeTruthy();
      expect(iconFilter.textContent?.trim()).toBe("");
      expect(iconFilter.getAttribute("aria-label")).toContain("Filtrar:");
    }
    const helmetFilter = showcase!.querySelector(
      '[data-card-icon-filter="helmet"]',
    ) as HTMLButtonElement;
    await act(async () => { helmetFilter.click(); });
    expect(helmetFilter.getAttribute("aria-pressed")).toBe("true");
    expect(
      [...host.querySelectorAll('[aria-label^="Melhorar "]')].map((pick) =>
        pick.getAttribute("aria-label"),
      ),
    ).toEqual(["Melhorar Elmo de Ferro", "Melhorar Lente de Mira"]);
    const hybridFilter = showcase!.querySelector(
      '[data-card-icon-filter="biological-hybrid"]',
    ) as HTMLButtonElement;
    await act(async () => { hybridFilter.click(); });
    expect(hybridFilter.getAttribute("aria-pressed")).toBe("true");
    // Sem cards no filtro: slot de card vazio, sem texto longo,
    // avisando o filtro aplicado com botão de limpar (27/12).
    const emptySlot = host.querySelector("[data-empty-card-slot]");
    expect(emptySlot).toBeTruthy();
    expect(emptySlot!.textContent).toContain("Nenhum card");
    expect(emptySlot!.textContent).toContain("Filtro aplicado");
    expect(host.textContent).not.toContain("Monte o deck no alquimista");
    const clearFilters = [...emptySlot!.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Limpar filtros",
    ) as HTMLButtonElement;
    expect(clearFilters).toBeTruthy();
    await act(async () => { clearFilters.click(); });
    // Limpar traz os cards de volta e o slot vazio some.
    expect(host.querySelector("[data-empty-card-slot]")).toBeNull();
    expect(
      host.querySelectorAll('[aria-label^="Melhorar "]').length,
    ).toBeGreaterThan(0);
    const allFilter = showcase!.querySelector(
      '[data-card-icon-filter="all"]',
    ) as HTMLButtonElement;
    expect(allFilter.getAttribute("aria-pressed")).toBe("true");
    // Indicador de mana também no selecionador (foto 27/12).
    expect(
      showcase!.querySelector('[aria-label="Melhorar Espada Curta"] [data-card-cost]')
        ?.textContent?.trim(),
    ).toBe("1");
    expect(
      host.querySelector('button[aria-label="Cartas anteriores"]')
    ).toBeTruthy();
    expect(
      host.querySelector('button[aria-label="Próximas cartas"]')
    ).toBeTruthy();
    expect(host.textContent).toContain("aprimorado");
    // O mostrador mostra os cards de verdade, clicáveis.
    const picks = [...host.querySelectorAll('[aria-label^="Melhorar "]')];
    expect(picks.length).toBeGreaterThan(0);
    expect(picks[0].textContent).toContain("Espada Curta");
    await act(async () => { (picks[0] as HTMLElement).click(); });
    // Mostrador fechou e o detalhe de melhorar voltou.
    expect(host.querySelector("[data-card-showcase]")).toBeNull();
    expect(host.textContent).toContain("Aprimorar");
    expect(host.textContent).toContain("Deck 1");
    // Selecionado também mostra o indicador de mana (foto 27/12).
    const selectedCost = host.querySelector(
      '[aria-label="Ampliar Espada Curta"] [data-card-cost]'
    );
    expect(selectedCost).toBeTruthy();
    expect(selectedCost!.textContent?.trim()).toBe("1");
    // E o zoom do selecionado também mostra o custo.
    const selectedCard = host.querySelector(
      '[aria-label="Ampliar Espada Curta"]'
    ) as HTMLElement;
    await act(async () => { selectedCard.click(); });
    const zoom = document.body.querySelector('[role="dialog"]');
    expect(zoom).toBeTruthy();
    expect(zoom!.querySelector("[data-card-cost]")?.textContent?.trim()).toBe("1");
    await act(async () => {
      (zoom!.querySelector('[aria-label="Fechar carta ampliada"]') as HTMLElement).click();
    });

    await click(host, "Decks");
    expect(host.textContent).toContain("Montagem de Deck");
    // Boxes dizem só "Deck" (ajuste do Humberto, 28/12); o nome
    // de cada um vive no aria-label do box.
    expect(
      host.querySelector('[aria-label^="Montar Deck Iniciante"]')
    ).toBeTruthy();
    expect(host.querySelector('[aria-label^="Montar Deck 2"]')).toBeTruthy();
    expect(host.querySelector('[aria-label^="Montar Deck 3"]')).toBeTruthy();
    // Guia de equipamentos acima dos boxes (28/12): ícone abre
    // balão com stats permitidos e reação; elmo só perneiras.
    const guide = host.querySelector("[data-equipment-guide]");
    expect(guide).toBeTruthy();
    expect(guide!.querySelectorAll("button")).toHaveLength(6);
    const helmet = guide!.querySelector(
      '[aria-label="Elmo: stats e reação"]'
    ) as HTMLButtonElement;
    await act(async () => { helmet.click(); });
    expect(host.textContent).toContain("anula desvio das perneiras");
    expect(host.textContent).toContain(
      "Só perneiras — não anula Instinto, Ilusão nem escudo"
    );
    const shield = guide!.querySelector(
      '[aria-label="Escudo: stats e reação"]'
    ) as HTMLButtonElement;
    await act(async () => { shield.click(); });
    expect(host.textContent).toContain("Só pool de resistência");
  });

  test("forja mobile: clique escolhe direto; detalhe só pressionando, com mana", async () => {
    const originalMatchMedia = window.matchMedia;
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
    try {
      const host = await render(
        <AlchemistScreen
          player={makePlayer()}
          createPlayer={() => undefined}
        />
      );
      await click(host, "Forja");
      await click(host, "Deck 1");
      const pick = host.querySelector(
        '[aria-label="Melhorar Espada Curta"]'
      ) as HTMLButtonElement;
      expect(pick).toBeTruthy();
      // Pressionar mostra o detalhe ao lado, com mana; soltar
      // fecha e o clique do soltar não escolhe.
      await act(async () => {
        pick.dispatchEvent(new Event("pointerdown", { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 420));
      });
      const explanation = host.querySelector(
        '[data-card-explanation="Espada Curta"]'
      );
      expect(explanation).toBeTruthy();
      expect(explanation!.className).toContain("pressInfo");
      expect(explanation!.textContent).toContain("1 mana");
      expect(explanation!.textContent).toContain("atk físico");
      expect(
        host.querySelector(
          '[data-card-showcase] [aria-label="Melhorar Espada Curta"] [data-card-cost]'
        )?.textContent?.trim()
      ).toBe("1");
      expect(
        host.querySelector(
          '[role="dialog"][aria-label="Detalhes de Espada Curta"] [data-card-cost]'
        )?.textContent?.trim()
      ).toBe("1");
      await act(async () => {
        window.dispatchEvent(new Event("pointerup"));
      });
      expect(host.querySelector("[data-card-press-preview]")).toBeNull();
      await act(async () => { pick.click(); });
      expect(host.querySelector("[data-card-showcase]")).toBeTruthy();
      // Clique seguinte escolhe direto, sem detalhe no caminho.
      await act(async () => { pick.click(); });
      expect(host.querySelector("[data-card-showcase]")).toBeNull();
      expect(host.textContent).toContain("Espada Curta");
      // Depois de selecionar, o detalhe segue mostrando a mana.
      expect(
        host.querySelector('[aria-label="Ampliar Espada Curta"] [data-card-cost]')
          ?.textContent?.trim()
      ).toBe("1");
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  test("receitas mobile: clique escolhe direto; detalhe só pressionando", async () => {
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
    const host = await render(
      <AlchemistScreen
        player={makePlayer({
          economy: {
            ...emptyEconomy(0),
            coins: 500,
            materials: { "scroll-weapon-common": 1 },
          },
        })}
        createPlayer={() => undefined}
      />
    );
    await click(host, "Forja");
    await click(host, "Construir");
    await click(host, "Escolher receita");
    const pick = host.querySelector(
      '[aria-label="Usar receita Pergaminho de Arma Comum"]'
    ) as HTMLButtonElement;
    expect(pick).toBeTruthy();
    await act(async () => {
      pick.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 420));
    });
    const press = host.querySelector("[data-card-press-preview]");
    expect(press).toBeTruthy();
    expect(press!.textContent).toContain("Pergaminho de Arma Comum");
    expect(press!.textContent).toContain("60 moedas");
    await act(async () => {
      window.dispatchEvent(new Event("pointerup"));
    });
    expect(host.querySelector("[data-card-press-preview]")).toBeNull();
    // Clique do soltar não escolhe; o seguinte escolhe direto.
    await act(async () => { pick.click(); });
    expect(host.querySelector('[aria-label="Lista de pergaminhos"]')).toBeTruthy();
    await act(async () => { pick.click(); });
    expect(host.querySelector('[aria-label="Lista de pergaminhos"]')).toBeNull();
    expect(
      host.querySelector('[aria-label="Receita de criação"]')?.textContent
    ).toContain("Arma Ataque físico");
  });

  test("forja: card de custo 1 não oferece o afixo Leve", async () => {
    const player = makePlayer({
      cardForge: {
        "Espada Curta": { percent: 50, affixes: [], pendingAffixes: 1 },
      },
    });
    const host = await render(
      <AlchemistScreen
        player={player}
        createPlayer={() => undefined}
      />
    );
    await click(host, "Forja");
    expect(host.textContent).toContain("Escolha o afixo ganho");
    const options = [...host.querySelectorAll("button")].map(
      (b) => b.textContent ?? ""
    );
    expect(options.some((t) => t.startsWith("Duradouro"))).toBe(true);
    expect(options.some((t) => t.startsWith("Sinérgico"))).toBe(true);
    expect(options.some((t) => t.startsWith("Leve"))).toBe(false);
  });

  test("nexian: habilidades, treinamento e progresso", async () => {
    const host = await render(
      <NexianScreen
        player={makePlayer()}
        createPlayer={() => undefined}
      />
    );
    // Menu direito sem voltar/trocar (Humberto, 28/12).
    expect(host.textContent).not.toContain("‹ Voltar");
    expect(host.textContent).not.toContain("Alquimista ›");
    expect(host.textContent).toContain("Habilidades");
    expect(host.textContent).toContain(Nexians[0].skills[0].name);

    expect(host.textContent).toContain("Treinar");
    expect(host.textContent).not.toContain("Treinamento");
    await clickMenu(host, "Treinar");
    expect(host.textContent).toContain("ATK Elemental");
    expect(host.querySelectorAll("[data-stat-icon]")).toHaveLength(8);
    expect(host.querySelectorAll("[data-celebration]")).toHaveLength(0);
    expect(host.textContent).toContain("Cristal de Vigor");
    expect(host.textContent).toContain("Cadeados 0/1");
    expect(host.textContent).not.toContain("Próximo break");

    await click(host, "Progresso");
    // Progresso (28/12): base sem buff -> build por origem -> final.
    expect(host.textContent).toContain("Poder");
    expect(host.textContent).toContain("Base");
    expect(host.textContent).toContain("Build");
    expect(host.textContent).toContain("Final");
    expect(host.textContent).toContain("ATK Elemental");
    expect(host.textContent).toContain("Sinergia 100 evolui");
    expect(host.textContent).toContain("cards");
    // Chip de buff clicável (28/12): clicar mostra a origem.
    const buffChip = [...host.querySelectorAll<HTMLButtonElement>("button")].find(
      (button) => button.getAttribute("aria-label") === "Pontos +1"
    );
    expect(buffChip).toBeDefined();
    expect(buffChip!.getAttribute("aria-pressed")).toBe("false");
    await act(async () => {
      buffChip!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(buffChip!.getAttribute("aria-pressed")).toBe("true");
    expect(buffChip!.textContent).toContain("Pontos");
    // Clicar num stat abre embaixo o que ele faz (28/12);
    // clicar noutro troca, no mesmo fecha.
    const speed = host.querySelector(
      '[aria-label="Velocidade: o que faz"]'
    ) as HTMLButtonElement;
    await act(async () => { speed.click(); });
    const speedHelp = host.querySelector('[data-stat-help="vel"]');
    expect(speedHelp).toBeTruthy();
    expect(speedHelp!.textContent).toContain("ordem do turno");
    expect(speedHelp!.textContent).toContain("bruto");
    expect(speedHelp!.textContent).toContain("efetivo");
    const resistance = host.querySelector(
      '[aria-label="Resistência: o que faz"]'
    ) as HTMLButtonElement;
    await act(async () => { resistance.click(); });
    expect(host.querySelector('[data-stat-help="vel"]')).toBeNull();
    expect(
      host.querySelector('[data-stat-help="resistance"]')!.textContent
    ).toContain("Dano físico ignora Resistência");
    await act(async () => { resistance.click(); });
    expect(host.querySelector("[data-stat-help]")).toBeNull();
  });

  test("life aos 80% celebra com selo, mesmo trancada", async () => {
    const player = makePlayer();
    const training = emptyAttributeTraining();
    training.bonus.vel = 5; // teto 6: 83%
    training.locked = ["vel"];
    player.activeNexian.setTraining(training);
    const host = await render(
      <NexianScreen
        player={player}
        createPlayer={() => undefined}
      />
    );
    await clickMenu(host, "Treinar");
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

  test("início: estágio IV tem tamanho próprio na dupla (não cai no III)", async () => {
    const player = makePlayer({
      nexianSquad: [new Nexian({ ...Nexians[0], stage: 4 })],
    });
    const host = await render(
      <NexianPanel player={player} createPlayer={() => undefined} />
    );
    const duo = host.querySelector("[data-home-stage]");
    expect(duo?.getAttribute("data-home-stage")).toBe("4");
    // A figura do nexian carrega a classe do estágio IV.
    expect(duo?.firstElementChild?.className).toContain("stage4");
  });

  test("nexian lateral: estágio IV marca o painel para vazar do espaço", async () => {
    const player = makePlayer({
      nexianSquad: [new Nexian({ ...Nexians[0], stage: 4 })],
    });
    const host = await render(
      <NexianScreen player={player} createPlayer={() => undefined} />
    );
    const panel = host.querySelector("[data-nexian-side-stage]");
    expect(panel?.getAttribute("data-nexian-side-stage")).toBe("4");
    expect(panel?.className).toContain("nexianCharacterPanel");
    expect(panel?.querySelector("[class*='nexianSideStage4']")).toBeTruthy();
    // Opções do menu continuam presentes para clicar acima da arte.
    expect(host.textContent).toContain("Habilidades");
    expect(host.textContent).toContain("Evolução");
  });

  test("início: botão Pontos abre menu e distribui em todos os stats", async () => {
    const player = makePlayer();
    let saved = 0;
    const host = await render(
      <NexianPanel player={player} createPlayer={() => { saved += 1; }} />
    );
    await click(host, "Pontos: 2");
    expect(host.textContent).toContain("ATK Físico");
    expect(host.textContent).toContain("Velocidade");
    const addHp = host.querySelector(
      '[aria-label="Distribuir 1 ponto em HP"]'
    ) as HTMLButtonElement;
    await act(async () => { addHp.click(); });
    expect(player.humanStats.hpMax).toBe(1);
    expect(player.humanStats.unspent).toBe(1);
    expect(saved).toBe(1);
  });
});
