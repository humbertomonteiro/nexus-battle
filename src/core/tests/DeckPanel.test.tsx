import { readFileSync } from "node:fs";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import DeckPanel from "../../pages/Dashboard/components/DuoScreens/DeckPanel";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { emptyEconomy } from "../services/Economy";
import { cardByName, starterCards } from "../../data/NexianCards";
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

/** Escudo grau I + arma grau II conquistados no deck ativo. */
function makeBuildPlayer(): Player {
  const shields = ["Escudo de Ferro", "Escudo Leve", "Escudo de Basalto"];
  const weapons = [
    "Espada Curta",
    "Lâmina Afiada",
    "Maça de Impacto",
    "Lâmina de Forja",
  ];
  const names = [...shields, ...weapons];
  const cards = names.map((name) => cardByName(name)!);
  const forge = (percent: number) => ({
    percent,
    affixes: [],
    pendingAffixes: 0,
  });
  return new Player({
    id: "2",
    name: "Humberto Araújo",
    nexianSquad: [new Nexian(Nexians[0])],
    deckBattle: cards,
    mana: 0,
    bag: [],
    nexiansAcquired: [],
    cardsAcquired: cards,
    humanGender: "male",
    economy: emptyEconomy(0),
    cardForge: {
      ...Object.fromEntries(shields.map((name) => [name, forge(30)])),
      ...Object.fromEntries(weapons.map((name) => [name, forge(50)])),
    },
    decks: [
      { id: "starter", name: "Deck Iniciante", cards: names },
      { id: "deck-2", name: "Deck 2", cards: [] },
      { id: "deck-3", name: "Deck 3", cards: [] },
    ],
    activeDeckId: "starter",
  });
}

const byLabel = (host: HTMLElement, label: string) =>
  document.querySelector(`[aria-label="${label}"]`) as HTMLButtonElement | null;
const byText = (host: HTMLElement, text: string) =>
  [...document.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === text
  ) as HTMLButtonElement | undefined;

describe("aba decks redesenhada", () => {
  beforeEach(() => {
    // Seletores em portal no body (30/12): limpa sobras.
    document.body.innerHTML = "";
    window.localStorage.removeItem("nexus-story-tutorial");
  });
  test("só deck ativo com tipos, manas presentes e especialização; botão troca", async () => {
    const player = makePlayer();
    const host = await render(
      <DeckPanel player={player} createPlayer={() => {}} />
    );

    expect(document.body.textContent).not.toContain("Toque num deck para\n          montar:");
    expect(byLabel(host, "Como funciona a montagem de deck")).toBeTruthy();

    // Só o deck ativo no painel (01/01); especialização ao lado.
    const boxes = [...document.querySelectorAll('[aria-label^="Montar "]')];
    expect(boxes).toHaveLength(1);
    expect(document.querySelector("[data-deck-specialization]")).toBeTruthy();
    expect(document.body.textContent).toContain("Especializações");
    expect(document.body.textContent).not.toContain("Especializações do deck");
    expect(document.body.textContent).not.toContain("cartas válidas");
    expect(document.body.textContent).toContain("Aprimore 3 escudos em 30%");
    // Item é ícone + alcunha objetivo, sem nome da peça.
    expect(byLabel(host, "Detalhes de Defensor")).toBeTruthy();
    expect(document.body.textContent).toContain("Em batalha");
    // Tipos e mana com ícone + número no box do iniciante:
    // os seis ícones de tipo sempre aparecem.
    for (const label of [
      "Elmo",
      "Peitoral",
      "Manoplas",
      "Perneiras",
      "Mão direita",
      "Mão esquerda",
    ]) {
      expect(document.querySelector(`[title^="${label}:"]`)).toBeTruthy();
    }
    expect(document.querySelector('[title*="de mana"]')).toBeTruthy();
    // Gasto de mana igual aos tipos: grade fixa 5x2 por box
    // (custos 1 a 9 + HP), cristal com o gasto dentro e a
    // quantidade embaixo, zero apagado (Humberto, 28/12).
    const manaGrids = document.querySelectorAll("[data-deck-mana-grid]");
    expect(manaGrids).toHaveLength(1);
    // Manas sem carta escondem (01/01).
    expect(
      manaGrids[0].querySelector('[title="0 card(s) de 9 de mana"]')
    ).toBeNull();
    // Trocar deck esconde as especializações e mostra os três.
    await act(async () => {
      byLabel(host, "Trocar de deck")!.click();
    });
    expect(document.querySelector("[data-deck-specialization]")).toBeNull();
    expect(document.querySelector("[data-deck-picker]")).toBeTruthy();
    expect(byLabel(host, "Usar Deck 2 em batalha")).toBeTruthy();
    expect(byLabel(host, "Usar Deck 3 em batalha")).toBeTruthy();
    await act(async () => {
      byLabel(host, "Usar Deck 2 em batalha")!.click();
    });
    expect(player.activeDeckId).toBe("deck-2");
    // Volta às especializações do deck escolhido, sem a frase.
    expect(document.querySelector("[data-deck-specialization]")).toBeTruthy();
    expect(document.body.textContent).not.toContain(
      "agora é o deck de batalha"
    );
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
      byLabel(host, "Trocar de deck")!.click();
    });
    await act(async () => {
      byLabel(host, "Usar Deck 2 em batalha")!.click();
    });
    await act(async () => {
      byLabel(host, "Montar Deck 2, 0 de 14 cards")!.click();
    });
    // Cima vazio (tipos com ícones) + baixo aberto com cards.
    expect(document.querySelector("[data-deck-top-strip]")).toBeTruthy();
    expect(document.body.textContent).toContain("Sem cards aqui — escolha embaixo");
    expect(document.querySelector("[data-card-showcase]")).toBeTruthy();
    expect(byLabel(host, "Pôr Espada Curta no deck")).toBeTruthy();
    expect(document.querySelector("[data-deck-top-types]")).toBeTruthy();

    // Escolher sobe para o de cima e o de baixo continua aberto.
    await act(async () => {
      byLabel(host, "Pôr Espada Curta no deck")!.click();
    });
    expect(document.querySelector("[data-card-showcase]")).toBeTruthy();
    expect(byLabel(host, "Ver Espada Curta ampliada")).toBeTruthy();
    expect(document.body.textContent).toContain("1/1 no deck");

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
    expect(document.querySelector("[data-deck-top-strip]")).toBeNull();
    expect(document.querySelector("[data-card-showcase]")).toBeNull();
    expect(player.decks.find((d) => d.id === "deck-2")!.cards).toEqual([
      "Elmo de Ferro",
    ]);
    expect(document.body.textContent).toContain("Deck 2 salvo com 1 carta(s).");
    expect(saved).toBeGreaterThan(0);
  });

  test("fechar com mudança pede decisão; filtro vazio limpa", async () => {
    const player = makePlayer();
    const host = await render(
      <DeckPanel player={player} createPlayer={() => {}} />
    );
    await act(async () => {
      byLabel(host, "Trocar de deck")!.click();
    });
    await act(async () => {
      byLabel(host, "Usar Deck 3 em batalha")!.click();
    });
    await act(async () => {
      byLabel(host, "Montar Deck 3, 0 de 14 cards")!.click();
    });
    await act(async () => {
      byLabel(host, "Pôr Espada Curta no deck")!.click();
    });
    await act(async () => {
      byLabel(host, "Fechar montagem sem salvar")!.click();
    });
    expect(document.body.textContent).toContain("Sair sem salvar?");
    await act(async () => {
      byText(host, "Continuar montando")!.click();
    });
    expect(document.querySelector("[data-card-showcase]")).toBeTruthy();

    // Filtro lendária: nenhum inicial é lendário, slot avisa.
    await act(async () => {
      byLabel(host, "Filtrar: Lendária")!.click();
    });
    expect(document.querySelector("[data-empty-card-slot]")).toBeTruthy();
    expect(document.body.textContent).toContain("Filtro aplicado");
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
      byLabel(host, "Trocar de deck")!.click();
    });
    await act(async () => {
      byLabel(host, "Usar Deck 2 em batalha")!.click();
    });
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
    expect(document.body.textContent).toContain("Deseja realmente desmontar esse card?");
    const help = byLabel(host, "O que é desmontar");
    expect(help).toBeTruthy();
    await act(async () => {
      help!.click();
    });
    expect(document.body.textContent).toContain("material de forja");
    const before = player.cardsAcquired.filter(
      (c) => c.name === "Elmo de Ferro"
    ).length;
    await act(async () => {
      byText(host, "Desmontar")!.click();
    });
    expect(
      player.cardsAcquired.filter((c) => c.name === "Elmo de Ferro").length
    ).toBe(before - 1);
    expect(document.body.textContent).toContain("Elmo de Ferro desmontada");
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
        byLabel(host, "Trocar de deck")!.click();
      });
      await act(async () => {
        byLabel(host, "Usar Deck 2 em batalha")!.click();
      });
      await act(async () => {
        byLabel(host, "Montar Deck 2, 0 de 14 cards")!.click();
      });
      // Clique seleciona direto, sem detalhe no caminho.
      await act(async () => {
        byLabel(host, "Pôr Espada Curta no deck")!.click();
      });
      expect(document.querySelector("[data-card-press-preview]")).toBeNull();
      expect(document.body.textContent).toContain("1/1 no deck");
      expect(byLabel(host, "Ver Espada Curta ampliada")).toBeTruthy();
      // Clique no já selecionado tira do deck.
      await act(async () => {
        byLabel(host, "Tirar Espada Curta do deck")!.click();
      });
      expect(document.body.textContent).toContain("0/1 no deck");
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
      const pressPreview = document.querySelector(
        "[data-card-press-preview]"
      );
      expect(pressPreview).toBeTruthy();
      // Portal no body como o seletor: detalhe nunca atrás dele.
      expect(pressPreview?.parentElement).toBe(document.body);
      await act(async () => {
        window.dispatchEvent(new Event("pointerup"));
      });
      expect(document.querySelector("[data-card-press-preview]")).toBeNull();
      await act(async () => {
        pick.click();
      });
      expect(document.body.textContent).toContain("0/1 no deck");
      // Clique seguinte seleciona normalmente.
      await act(async () => {
        pick.click();
      });
      expect(document.body.textContent).toContain("1/1 no deck");
    } finally {
      window.matchMedia = original;
    }
  });

  test("tutorial da história guia montar o deck até salvar; seletor em portal", async () => {
    window.localStorage.setItem(
      "nexus-story-tutorial",
      JSON.stringify({
        kind: "deck",
        speaker: "Edran Veyl",
        text: "Ganhou um escudo bom. Agora edite o deck.",
        button: "Editar o deck",
      })
    );
    const player = makePlayer();
    const host = await render(
      <DeckPanel player={player} createPlayer={() => {}} />
    );
    const guide = document.querySelector("[data-story-deck-guide]");
    expect(guide?.textContent).toContain("Edran Veyl");
    expect(guide?.textContent).toContain("Em batalha");
    // Diálogo do tutorial na área de deck: a tela rola no Y
    // (02/01) e o deck em batalha é o alvo destacado.
    expect(document.querySelector("[data-story-deck-scroll]")).toBeTruthy();
    expect(guide?.getAttribute("data-story-deck-guide-location")).toBe(
      "panel"
    );
    expect(
      document.querySelector('[data-guide-highlight="deck"]')
    ).toBeTruthy();

    const box = document.querySelector(
      '[aria-label^="Montar Deck Iniciante"]'
    ) as HTMLButtonElement;
    await act(async () => box.click());
    // Seletor e faixa de cima em portal no body: nunca atrás
    // dos menus laterais (30/12).
    const showcase = document.querySelector("[data-card-showcase]");
    expect(showcase?.parentElement).toBe(document.body);
    // Montar deck é tela inteira acima dos menus (31/12);
    // os outros seletores entram um por um depois.
    expect(showcase?.getAttribute("data-showcase-placement")).toBe(
      "fullScreen"
    );
    const strip = document.querySelector("[data-deck-top-strip]");
    expect(strip?.parentElement).toBe(document.body);
    // Na montagem o diálogo mora na faixa de cima, visível
    // acima do seletor -- nunca atrás dele (02/01).
    expect(strip?.getAttribute("data-story-deck-top-strip")).toBe("true");
    expect(showcase?.getAttribute("data-story-deck-tutorial")).toBe("true");
    const editorGuide = document.querySelector("[data-story-deck-guide]");
    expect(editorGuide?.getAttribute("data-story-deck-guide-location")).toBe(
      "editor"
    );
    expect(strip?.contains(editorGuide)).toBe(true);
    expect(editorGuide?.textContent).toContain("Salvar deck");
    expect(
      document.querySelector('[data-guide-highlight="save-deck"]')
    ).toBeTruthy();

    const save = byText(host, "Salvar deck")!;
    await act(async () => save.click());
    expect(document.querySelector("[data-story-deck-guide]")).toBeNull();
    expect(window.localStorage.getItem("nexus-story-tutorial")).toBeNull();
  });
  test("missão 1: salvar exige o escudo e entrega o guia do manual", async () => {
    window.localStorage.setItem(
      "nexus-story-tutorial",
      JSON.stringify({
        kind: "deck",
        speaker: "Edran Veyl",
        text: "Abra seu deck e adicione o escudo que acabou de receber.",
        button: "EDITAR ARSENAL",
        rewardCard: "Escudo de Basalto",
        manualAfterDeck: true,
      })
    );
    const player = makePlayer();
    player.addCard(cardByName("Escudo de Basalto")!);
    const host = await render(
      <DeckPanel player={player} createPlayer={() => {}} />
    );
    const box = document.querySelector(
      '[aria-label^="Montar Deck Iniciante"]'
    ) as HTMLButtonElement;
    await act(async () => box.click());
    expect(
      document.querySelector("[data-story-deck-guide]")?.textContent
    ).toContain("Escudo de Basalto");

    const save = byText(host, "Salvar deck")!;
    await act(async () => save.click());
    expect(document.body.textContent).toContain(
      "Adicione o Escudo de Basalto ao deck antes de salvar."
    );
    expect(document.querySelector("[data-card-showcase]")).toBeTruthy();

    const shield = document.querySelector(
      '[aria-label="Pôr Escudo de Basalto no deck"]'
    ) as HTMLButtonElement;
    expect(shield).toBeTruthy();
    expect(shield.getAttribute("data-guide-highlight")).toBe("reward-card");
    await act(async () => shield.click());
    expect(
      document.querySelector('[data-guide-highlight="save-deck"]')
    ).toBeTruthy();
    await act(async () => byText(host, "Salvar deck")!.click());
    expect(document.querySelector("[data-story-deck-guide]")).toBeNull();
    expect(
      JSON.parse(window.localStorage.getItem("nexus-story-tutorial")!)
    ).toEqual({ kind: "manual", step: 0 });
  });

  test("duas conquistadas: Ativar escolhe, persiste no deck e alcunha vai ao nome", async () => {
    const player = makeBuildPlayer();
    const host = await render(
      <DeckPanel player={player} createPlayer={() => {}} />
    );
    // Maior grau é o padrão: arma II; nome só primeiro + alcunha.
    expect(player.displayName).toBe("Humberto, O Destruidor");
    expect(document.body.textContent).toContain("Humberto, O Destruidor");
    expect(document.body.textContent).not.toContain("Humberto Araújo,");
    // Ativar só na conquistada que não está ativa.
    expect(byLabel(host, "Ativar Defensor")).toBeTruthy();
    expect(byLabel(host, "Ativar O Destruidor")).toBeNull();
    await act(async () => {
      byLabel(host, "Ativar Defensor")!.click();
    });
    expect(player.activeBuild?.definition.piece).toBe("shield");
    expect(player.displayName).toBe("Humberto, Defensor");
    expect(
      player.decks.find((d) => d.id === "starter")!.buildPiece
    ).toBe("shield");
    // Persiste no save (props) e volta no jogador recriado.
    const recreated = new Player(player.toProps());
    expect(recreated.activeBuild?.definition.piece).toBe("shield");
    expect(recreated.displayName).toBe("Humberto, Defensor");
    // Agora o botão aparece na outra.
    expect(byLabel(host, "Ativar O Destruidor")).toBeTruthy();
    expect(byLabel(host, "Ativar Defensor")).toBeNull();
  });

  test("detalhes mostram todos os graus com atual e próximo destacados", async () => {
    const player = makeBuildPlayer();
    const host = await render(
      <DeckPanel player={player} createPlayer={() => {}} />
    );
    await act(async () => {
      byLabel(host, "Detalhes de Defensor")!.click();
    });
    const detail = document.querySelector("[data-build-detail]");
    expect(detail).toBeTruthy();
    expect(detail!.textContent).toContain("Defensor");
    expect(detail!.textContent).toContain("Guardião de Ferro");
    expect(detail!.textContent).toContain("Bastião");
    expect(
      detail!.querySelector('[data-build-grade="1"]')!.getAttribute(
        "data-build-grade-state"
      )
    ).toBe("atual");
    expect(
      detail!.querySelector('[data-build-grade="2"]')!.getAttribute(
        "data-build-grade-state"
      )
    ).toBe("proximo");
    expect(
      detail!.querySelector('[data-build-grade="3"]')!.getAttribute(
        "data-build-grade-state"
      )
    ).toBe("futuro");
    await act(async () => {
      byLabel(host, "Fechar detalhes")!.click();
    });
    expect(document.querySelector("[data-build-detail]")).toBeNull();
    // Sem grau: grau I é o próximo objetivo.
    await act(async () => {
      byLabel(host, "Detalhes de A Fortaleza Viva")!.click();
    });
    const empty = document.querySelector("[data-build-detail]")!;
    expect(
      empty.querySelector('[data-build-grade="1"]')!.getAttribute(
        "data-build-grade-state"
      )
    ).toBe("proximo");
  });
});

describe("rolagem Y nos diálogos do tutorial na área de deck", () => {
  test("painel, faixa de cima, seletor e balão não travam o eixo Y", () => {
    const deckCss = readFileSync(
      "src/pages/Dashboard/components/DuoScreens/DeckPanel.module.css",
      "utf8"
    );
    const showcaseCss = readFileSync(
      "src/ui/CardShowcase.module.css",
      "utf8"
    );
    const guideCss = readFileSync(
      "src/ui/StoryManualGuide.module.css",
      "utf8"
    );
    const tokens = readFileSync("src/styles/design-tokens.css", "utf8");

    // Painel de deck com diálogo: rola no Y, nunca no X, e a
    // área do deck não é esmagada pela altura fixa.
    expect(deckCss).toMatch(
      /\.wrapStoryGuide \{[^}]*overflow-y: auto;[^}]*overflow-x: hidden;[^}]*touch-action: pan-y;/
    );
    expect(deckCss).toMatch(
      /\.wrapStoryGuide \.deckArea,[^}]*min-height: var\(--deck-story-guide-area-min\);/
    );
    // Faixa de cima da montagem rola no Y com Salvar visível.
    expect(deckCss).toMatch(
      /\.topStrip \{[^}]*overflow-y: auto;[^}]*overflow-x: hidden;[^}]*touch-action: pan-y;/
    );
    expect(deckCss).toMatch(
      /\.topStripStoryGuide \.topHead \{[^}]*position: sticky;/
    );
    expect(deckCss).toMatch(
      /\.pickCardStoryGuide \{[^}]*touch-action: pan-x pan-y;/
    );
    // Seletor em tela cheia no tutorial: reserva para o
    // diálogo e rolagem Y própria, sem eixo X da tela.
    expect(showcaseCss).toMatch(
      /\.fullScreen\[data-story-deck-tutorial="true"\] \{[^}]*overflow-y: auto;[^}]*overflow-x: hidden;[^}]*touch-action: pan-y;/
    );
    expect(showcaseCss).toContain("--deck-story-guide-editor-reserve");
    // Balão fixo do guia seguinte não prende roda/arrastar;
    // só os botões capturam o toque.
    expect(guideCss).toMatch(
      /\.bubble \{[^}]*pointer-events: none;[^}]*touch-action: pan-y;/
    );
    expect(guideCss).toMatch(
      /\.bubble button \{[^}]*pointer-events: auto;/
    );
    expect(tokens).toContain("--deck-story-guide-area-min:");
    expect(tokens).toContain("--deck-story-guide-editor-reserve:");
  });
});

describe("deck ativo em fit-content ao lado das especializações", () => {
  test("box do deck não estica para a altura das especializações", () => {
    const deckCss = readFileSync(
      "src/pages/Dashboard/components/DuoScreens/DeckPanel.module.css",
      "utf8"
    );

    // Deck na altura do próprio conteúdo, alinhado ao topo,
    // com teto da área para o miolo rolar no Y se precisar.
    expect(deckCss).toMatch(
      /\.deckArea > \.deckBox \{[^}]*align-self: start;[^}]*height: fit-content;[^}]*max-height: 100%;/
    );
    // Miolo dimensionado pelo conteúdo (não flex: 1 esticando
    // o box), podendo encolher e rolar no Y sob o teto.
    expect(deckCss).toMatch(
      /\.deckArea > \.deckBox \.deckBoxMain \{[^}]*flex: 0 1 auto;/
    );
    expect(deckCss).toMatch(
      /\.deckBoxMain \{[^}]*overflow-y: auto;[^}]*overflow-x: hidden;/
    );
    // Especializações seguem em altura cheia: a grade estica
    // a linha e o quadro rola por dentro no Y, nunca no X.
    expect(deckCss).toMatch(/\.deckArea \{[^}]*align-items: stretch;/);
    expect(deckCss).toMatch(
      /\.specialization \{[^}]*overflow-y: auto;[^}]*overflow-x: hidden;/
    );
    // Retrato empilhado: sem teto percentual, cada box fica
    // na altura do próprio conteúdo.
    expect(deckCss).toMatch(
      /@media \(max-width: 900px\) and \(orientation: portrait\) \{[\s\S]*?\.deckArea > \.deckBox \{\s*max-height: none;/
    );
  });
});
