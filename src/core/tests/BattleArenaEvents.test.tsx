import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { PlayerContext } from "../../contexts/PlayerContext";
import { Nexians } from "../../data/NexiansData";
import { ignisStageStats } from "../services/NexianEvolution";
import { makeSupportConfig } from "../services/SupportSquad";

// UI test for Humberto's annotated-capture adjustments (23/12) and
// his follow-up the same day: opponent skills hidden behind a toggle,
// equipment slots visible on both bottom corners, and NO giant event
// dialog — the field animates the action and a discreet feed line
// names the outcome while play flows to the next player.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function playerProps(name: string, nexianName: string): PlayerProps {
  const template = Nexians.find((nexian) => nexian.name === nexianName)!;
  // Cenários antigos assumem o Ignis de antes da Fase 8, que hoje
  // é o estágio 2 (save migrado) -- velocidade decide quem abre.
  const data =
    nexianName === "Ignis"
      ? { ...template, stage: 2, stats: ignisStageStats(2) }
      : template;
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
    document.body.innerHTML = "";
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

  async function renderArena(opponentSupport = false) {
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
          <BattleArena
            opponent={{
              ...playerProps("Storm", "Storm"),
              supportSquad: opponentSupport
                ? [
                    makeSupportConfig(
                      Nexians.find((entry) => entry.name === "Jeneryn")!,
                      0,
                      { fieldAction: "rhythm" }
                    ),
                    null,
                  ]
                : undefined,
            }}
          />
        </PlayerContext.Provider>
      );
    });
  }


  test("habilidades do oponente escondidas nos detalhes da placa; slots do jogador visíveis; oponente só no turno dele", async () => {
    await renderArena();

    // Slots do jogador sempre; do oponente só no turno dele
    // (Humberto 30/12) — aqui é o turno do jogador.
    expect(
      document.querySelector(
        '[aria-label="Slots de equipamento do seu personagem"]'
      )
    ).not.toBeNull();
    expect(
      document.querySelector(
        '[aria-label="Slots de equipamento do oponente"]'
      )
    ).toBeNull();

    // Opponent skills hide inside his plate details (Fase 1.4
    // refinement): no toggle over his mana rail anymore.
    expect(
      document.querySelector(
        'button[aria-label="Ver habilidades do oponente"]'
      )
    ).toBeNull();
    expect(document.body.textContent).not.toContain("Habilidades do oponente");
    const plate = document.querySelector<HTMLButtonElement>(
      '[aria-label^="Dupla oponente:"]'
    );
    expect(plate).not.toBeNull();
    await act(async () => plate!.click());
    const details = document.querySelector('[aria-label^="Detalhes de "]');
    expect(details).not.toBeNull();
    expect(details!.textContent).toContain("Habilidades");
  });

  test("sem mão fixa: botão Deck sobe os cards, slots ao lado, sem Passar turno", async () => {
    await renderArena();

    // No fixed hand anymore (27/12): deck button bottom-left raises
    // the cards; the player's slots sit beside it in the strip.
    expect(
      document.querySelector('[aria-label="Sua mão de cartas"]')
    ).toBeNull();
    const strip = document.querySelector(
      '[aria-label="Deck, equipamentos e habilidades"]'
    );
    expect(strip).not.toBeNull();
    const deck = strip!.querySelector<HTMLButtonElement>(
      'button[aria-label^="Abrir deck"]'
    );
    expect(deck).not.toBeNull();
    expect(
      strip!.querySelector(
        '[aria-label="Slots de equipamento do seu personagem"]'
      )
    ).not.toBeNull();
    // No pass-turn button: the skill ends the turn.
    expect(document.body.textContent).not.toContain("Passar turno");
    // Opening the deck raises the card slide.
    await act(async () => deck!.click());
    expect(
      document.querySelector('[role="dialog"][aria-label="Suas cartas"]')
    ).not.toBeNull();

    // Mana horizontal acima dos slots do jogador (30/12).
    expect(document.querySelector('[aria-label^="Sua mana "]')).not.toBeNull();

    // Hamburger (27/12): exit and sounds live inside the menu.
    expect(
      document.querySelector('button[aria-label="Sair da partida"]')
    ).toBeNull();
    const menu = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Menu da batalha"]'
    );
    expect(menu).not.toBeNull();
    await act(async () => menu!.click());
    expect(
      document.querySelector('button[aria-label="Sair da partida"]')
    ).not.toBeNull();
    const sound = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Desligar o som"], button[aria-label="Ligar o som"]'
    );
    expect(sound).not.toBeNull();
    const before = sound!.getAttribute("aria-label");
    await act(async () => sound!.click());
    expect(sound!.getAttribute("aria-label")).not.toBe(before);
    expect(window.localStorage.getItem("nexus-battle-sound-muted")).toMatch(
      /^[01]$/
    );
  });

  test("mana perto dos slots (30/12), efeitos em ícone sob as placas, habilidades à direita", async () => {
    await renderArena();

    const hand = document.querySelector(
      '[aria-label="Deck, equipamentos e habilidades"]'
    );
    expect(hand).not.toBeNull();
    // Mana do jogador horizontal logo acima dos slots dele, na
    // faixa; a do oponente escondida junto dos slots dele.
    const mana = hand!.querySelector('[aria-label^="Sua mana "]');
    expect(mana).not.toBeNull();
    expect(mana!.className).toContain("playerManaBar");
    expect(
      document.querySelector('[aria-label^="Mana do oponente "]')
    ).toBeNull();
    // Skills stay in the bottom strip (right); effects left it too.
    expect(
      hand!.querySelector('[aria-label="Suas habilidades elementais"]')
    ).not.toBeNull();
    expect(
      hand!.querySelector('[aria-label="Efeitos ativos do seu nexian"]')
    ).toBeNull();
    // Effect rows exist under both plates, icon-only: no "efeitos"
    // label, no "nenhum" text occupying the field.
    for (const label of [
      "Efeitos ativos do seu nexian",
      "Efeitos ativos do oponente",
    ]) {
      const row = document.querySelector(`[aria-label="${label}"]`);
      expect(row).not.toBeNull();
      expect(row!.textContent).not.toContain("Efeitos");
      expect(row!.textContent).not.toContain("nenhum");
    }
    // Corner plates are lean: no mana crystals inside them.
    for (const label of ["Sua dupla", "Dupla oponente"]) {
      const plate = document.querySelector(`[aria-label^="${label}:"]`);
      expect(plate).not.toBeNull();
      expect(plate!.querySelector('[aria-label*="mana"]')).toBeNull();
    }
    // Botão minimalista mostra slots + mana do oponente sob
    // demanda, fora do turno dele; clicar de novo esconde.
    const toggle = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Mostrar equipamentos do oponente"]'
    );
    expect(toggle).not.toBeNull();
    await act(async () => toggle!.click());
    expect(
      document.querySelector(
        '[aria-label="Slots de equipamento do oponente"]'
      )
    ).not.toBeNull();
    const oppMana = document.querySelector(
      '[aria-label^="Mana do oponente "]'
    );
    expect(oppMana).not.toBeNull();
    expect(oppMana!.className).toContain("opponentManaBar");
    const hide = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Esconder equipamentos do oponente"]'
    );
    expect(hide).not.toBeNull();
    await act(async () => hide!.click());
    // Saída animada: aguarda o AnimatePresence desmontar.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 700));
    });
    expect(
      document.querySelector('[aria-label^="Mana do oponente "]')
    ).toBeNull();
    // Sem ícones flutuantes sobre o nexian (turno/efeito orbitando).
    expect(document.querySelector(".turnMarker")).toBeNull();
    expect(document.querySelector(".statusAura")).toBeNull();

    // The "Seu turno" label is gone; skills sit in a two-row grid
    // with room for five (three techniques + two from cards), each
    // plaque carrying its rarity background class.
    expect(hand!.textContent).not.toContain("Seu turno");
    const skillGrid = hand!.querySelector<HTMLElement>(
      '[aria-label="Suas habilidades elementais"] .skillBarSkills'
    );
    expect(skillGrid).not.toBeNull();
    expect(skillGrid!.style.gridTemplateColumns).toContain("repeat(3");
    const plaques = skillGrid!.querySelectorAll(".skillPlaque");
    expect(plaques.length).toBeGreaterThan(0);
    plaques.forEach((plaque) =>
      expect(plaque.className).toMatch(/skillRarity-/)
    );
    // Name carries category + element; grade lives in the shared
    // circular badge half out of the corner (28/12), cooldown in
    // its own sphere (27/12).
    expect(skillGrid!.textContent).toContain("Projeção de Fogo");
    expect(skillGrid!.textContent).not.toMatch(/de Fogo (I|II|III|IV)/);
    expect(skillGrid!.querySelector('[data-grade-badge]')).toBeTruthy();
    expect(skillGrid!.querySelector('[aria-label^="Grau "]')).toBeTruthy();
    expect(
      skillGrid!.querySelectorAll('[aria-label^="Recarga "]').length
    ).toBe(plaques.length);
  });

  test("slots do oponente abertos escondem os suportes dele (mobile); fechar traz de volta", async () => {
    await renderArena(true);
    const rail = () =>
      document.querySelector('[aria-label="Suportes do oponente"]');
    expect(rail()).not.toBeNull();
    expect(rail()!.getAttribute("data-support-concealed")).toBeNull();

    const toggle = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Mostrar equipamentos do oponente"]'
    );
    await act(async () => toggle!.click());
    expect(rail()!.getAttribute("data-support-concealed")).toBe("true");
    expect(rail()!.className).toContain("supportRailConcealed");

    const hide = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Esconder equipamentos do oponente"]'
    );
    await act(async () => hide!.click());
    expect(rail()!.getAttribute("data-support-concealed")).toBeNull();
  });

  test("placas enxutas: só HP e sinergia; detalhes no toque; sem contagem de mana", async () => {
    await renderArena();

    // Lean plate: HP + SIN only — no people/attack/human lines.
    const plate = document.querySelector<HTMLButtonElement>(
      '[aria-label^="Dupla oponente:"]'
    );
    expect(plate).not.toBeNull();
    expect(plate!.textContent).toContain("HP");
    expect(plate!.textContent).toContain("SIN");
    expect(plate!.textContent).not.toContain("Físico");
    expect(plate!.textContent).not.toContain("precisão");
    // Opponent effect row exists even when empty (icon-only, Fase
    // 1.4): no label and no "nenhum" text in the field.
    const oppEffects = document.querySelector(
      '[aria-label="Efeitos ativos do oponente"]'
    );
    expect(oppEffects).not.toBeNull();
    expect(oppEffects!.textContent).not.toContain("nenhum");
    // No numeric mana count anywhere (crystals communicate).
    const manaRows = document.querySelectorAll(
      '[aria-label^="Sua mana "], [aria-label^="Mana do oponente "]'
    );
    expect(manaRows.length).toBeGreaterThan(0);
    manaRows.forEach((row) =>
      expect(row.textContent).not.toMatch(/\d+\/\d+/)
    );

    // Tap opens details with everything that left the plate; close works.
    await act(async () => plate!.click());
    const details = document.querySelector('[aria-label^="Detalhes de "]');
    expect(details).not.toBeNull();
    expect(details!.textContent).toContain("ATK F");
    expect(details!.textContent).toContain("AMP E");
    // Precisão fora dos chips de cima; só no stat PRE abaixo.
    expect(details!.textContent).not.toContain("precisão");
    expect(details!.textContent).toContain("PRE");
    const close = details!.querySelector<HTMLButtonElement>(
      'button[aria-label="Fechar detalhes"]'
    );
    await act(async () => close!.click());
    expect(document.querySelector('[aria-label^="Detalhes de "]')).toBeNull();
  });

  test("sair minimalista e fechar box no canto superior direito (30/12)", async () => {
    await renderArena();
    const menu = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Menu da batalha"]'
    );
    await act(async () => menu!.click());
    const leave = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Sair da partida"]'
    );
    expect(leave).not.toBeNull();
    await act(async () => leave!.click());
    expect(document.body.textContent).toContain("Sair da partida?");
    // Fechar ✕ do box (canto superior direito) cancela a saída.
    const close = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Fechar"]'
    );
    expect(close).not.toBeNull();
    expect(close!.className).toContain("boxClose");
    await act(async () => close!.click());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 500));
    });
    expect(document.body.textContent).not.toContain("Sair da partida?");
  });

  test("ação anima no campo sem diálogo gigante e o jogo flui", async () => {
    await renderArena();

    const skillButton = Array.from(
      document.querySelectorAll<HTMLButtonElement>(".skillPlaque")
    ).find((button) => !button.disabled);
    expect(skillButton).toBeDefined();

    await act(async () => skillButton!.click());

    // No event dialog, no Continuar holding the next player.
    expect(
      document.querySelector('[aria-label="O que aconteceu na batalha"]')
    ).toBeNull();
    expect(
      Array.from(document.querySelectorAll("button")).find(
        (button) => button.textContent?.trim() === "Continuar"
      )
    ).toBeUndefined();

    // The discreet feed line names the outcome instead.
    expect(document.body.textContent).toMatch(/dano|errou|crítico|desviou/i);
  });
});
