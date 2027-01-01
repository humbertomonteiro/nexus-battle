import React, { act } from "react";
import { createRoot } from "react-dom/client";
import InventoryPanel from "../../pages/Dashboard/components/InventoryPanel";
import DeckPanel from "../../pages/Dashboard/components/DuoScreens/DeckPanel";
import ForgePanel from "../../pages/Dashboard/components/DuoScreens/ForgePanel";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { migrateSavedPlayer } from "../services/SaveMigration";
import { starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Regressão (Humberto, 26/12): peça criada na forja tem nome
 * próprio e não está no catálogo fixo, mas é card de verdade
 * da coleção. Depois de salvar/recarregar/migrar ela precisa
 * aparecer no inventário (cópias, busca, filtros, zoom e
 * desmonte de sobra), na montagem de deck e na forja.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const CREATED_NAME = "Espada do Humberto";

function makeReloadedPlayer(): Player {
  const template = JSON.parse(JSON.stringify(Nexians[0]));
  template.level = 30;
  const player = new Player({
    id: "p1",
    name: "Humberto",
    nexianSquad: [new Nexian(template)],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [template],
    cardsAcquired: [...starterCards],
    decks: [
      {
        id: "starter",
        name: "Deck Iniciante",
        cards: starterCards.map((card) => card.name),
      },
    ],
    devAllCards: false,
    humanGender: "male",
    economy: {
      coins: 5000,
      jewels: 0,
      energy: 30,
      energyUpdatedAt: Date.now(),
      materials: { "metal-common": 9, "scroll-weapon-common": 1 },
      seenMaterialIds: ["metal-common", "scroll-weapon-common"],
      artifacts: [],
    },
  } as never);

  const created = player.createCard(
    {
      path: "weaponPhysical",
      rarity: "common",
      scrollId: "scroll-weapon-common",
      name: CREATED_NAME,
    },
    30,
    () => 0.99
  );
  expect(created.ok).toBe(true);

  // Salva, recarrega e migra como um save real. A segunda cópia
  // no DTO prova cópias/sobra/desmonte sem duplicar a entrada.
  const dto = JSON.parse(JSON.stringify(player.toDTO()));
  const createdSnapshot = dto.cardsAcquired.find(
    (card: { name: string }) => card.name === CREATED_NAME
  );
  dto.cardsAcquired.push(JSON.parse(JSON.stringify(createdSnapshot)));
  dto.decks[0].cards.push(CREATED_NAME);
  dto.cardForge = {
    [CREATED_NAME]: { percent: 40, affixes: [], pendingAffixes: 0 },
  };
  dto.devAllCards = false;

  return new Player(migrateSavedPlayer(dto) as never);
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

async function click(element: Element | null | undefined) {
  expect(element).toBeTruthy();
  await act(async () => {
    (element as HTMLElement).click();
  });
}

function buttonByText(root: ParentNode, text: string) {
  return [...root.querySelectorAll("button")].find(
    (button) => button.textContent?.trim() === text
  );
}

async function setSearch(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;
  await act(async () => {
    setter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("peça criada no inventário, deck e forja", () => {
  beforeEach(() => { document.body.innerHTML = ""; });
  test("inventário une catálogo e criada sem duplicar, com busca/filtro/zoom/desmonte", async () => {
    const player = makeReloadedPlayer();
    const host = await render(
      <InventoryPanel player={player} createPlayer={() => undefined} />
    );

    expect(document.body.textContent).toContain(CREATED_NAME);
    expect(document.body.textContent).toContain("TODOS OS CARDS (57)");
    expect(document.body.textContent).toContain("11/57");
    expect(document.body.textContent).toContain("2 cópia(s) · 1 sobrando");
    expect(
      document.querySelectorAll(`[aria-label^="${CREATED_NAME} —"]`)
    ).toHaveLength(1);

    // Só ícones + busca (28/12): sem botão abrindo popup de
    // filtros; o filtro de raridade por ícone mantém a criada.
    expect(document.querySelector('[aria-label="Abrir filtros"]')).toBeFalsy();
    await click(document.querySelector('[aria-label="Filtrar: Comum"]'));
    expect(document.body.textContent).toContain(CREATED_NAME);

    // Busca pelo nome próprio encontra só ela.
    const search = document.querySelector(
      'input[aria-label="Buscar carta pelo nome"]'
    ) as HTMLInputElement;
    await setSearch(search, "Humberto");
    expect(document.body.textContent).toContain("TODOS OS CARDS (1)");
    expect(document.body.textContent).toContain(CREATED_NAME);

    // Zoom padrão abre a criada com o efeito escrito.
    await click(document.querySelector(`[aria-label^="${CREATED_NAME} —"]`));
    const dialog = document.body.querySelector(
      `[role="dialog"][aria-label="Carta ${CREATED_NAME}"]`
    );
    expect(dialog).toBeTruthy();
    expect(dialog?.textContent).toContain("atk físico");
    await click(
      dialog?.querySelector('[aria-label="Fechar carta ampliada"]')
    );

    // Sobra desmonta; a cópia do deck/última permanece.
    await click(
      document.querySelector(
        `[aria-label="Desmontar uma cópia sobrando de ${CREATED_NAME}"]`
      )
    );
    expect(document.body.textContent).toContain(
      "Deseja realmente desmontar esse card?"
    );
    await click(buttonByText(host, "Desmontar"));
    expect(
      player.cardsAcquired.filter((card) => card.name === CREATED_NAME)
    ).toHaveLength(1);
    expect(document.body.textContent).toContain(`${CREATED_NAME} desmontada`);
  });

  test("deck e forja enxergam a criada recarregada", async () => {
    const player = makeReloadedPlayer();

    await render(
      <DeckPanel player={player} createPlayer={() => undefined} />
    );
    // Aba Decks: clicar num box abre os mostradores.
    await click(
      document.querySelector('[aria-label^="Montar Deck Iniciante"]') ??
        document.querySelector('[aria-label^="Montar "]')
    );
    const deckSearch = document.querySelector(
      'input[aria-label="Buscar card para o deck"]'
    ) as HTMLInputElement;
    await setSearch(deckSearch, "Humberto");
    expect(document.body.textContent).toContain(CREATED_NAME);
    expect(document.body.textContent).toContain("1/2 no deck");
    expect(
      document.querySelector(`[aria-label="Ver ${CREATED_NAME} ampliada"]`)
    ).toBeTruthy();

    document.body.innerHTML = "";
    await render(
      <ForgePanel player={player} createPlayer={() => undefined} />
    );
    await click(
      [...document.querySelectorAll("button")].find((button) =>
        button.textContent?.includes("Cards")
      )
    );
    const forgeSearch = document.querySelector(
      'input[type="search"]'
    ) as HTMLInputElement;
    await setSearch(forgeSearch, "Humberto");
    await click(
      document.querySelector(`[aria-label="Melhorar ${CREATED_NAME}"]`)
    );
    expect(document.body.textContent).toContain(CREATED_NAME);
    expect(document.body.textContent).toContain("40% aprimorado");
    expect(document.body.textContent).toContain("Base");
    expect(document.body.textContent).toContain("Agora");
    expect(document.body.textContent).toMatch(
      /\+7 de atk físico\s*\+9 de atk físico/
    );
    expect(
      player.cardsAcquired.find((card) => card.name === CREATED_NAME)
        ?.baseCard?.statsChanges[0].value
    ).toBe(7);
  });
});
