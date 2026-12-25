import React, { act } from "react";
import { createRoot } from "react-dom/client";
import CardsPanel from "../../pages/Dashboard/components/CardsPanel";
import InventoryPanel from "../../pages/Dashboard/components/InventoryPanel";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { cardByName, starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Ajuste de páginas (Humberto, 24/12): desmontar card duplicado
 * saiu do Inventário e veio para a página de cards, junto da
 * carta duplicada. Última cópia e as do deck nunca desmontam.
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
    // Espada Curta duplicada: 1 no deck + 1 sobrando.
    cardsAcquired: [...starterCards, cardByName("Espada Curta")!],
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

describe("desmontar na página de cards", () => {
  test("botão aparece só na duplicada e desmonta virando material", async () => {
    const player = makePlayer();
    let saved: PlayerProps | null = null;
    const host = await render(
      <CardsPanel
        player={player}
        createPlayer={(props) => {
          saved = props;
        }}
      />
    );

    const buttons = host.querySelectorAll(
      'button[aria-label^="Desmontar 1 cópia duplicada"]'
    );
    expect(buttons).toHaveLength(1);
    expect(buttons[0].getAttribute("aria-label")).toContain("Espada Curta");
    expect(host.textContent).toContain("1 sobrando");

    await act(async () => {
      (buttons[0] as HTMLButtonElement).click();
    });

    expect(
      player.cardsAcquired.filter((c) => c.name === "Espada Curta")
    ).toHaveLength(1);
    expect(player.economy.materials["metal-common"]).toBe(2);
    expect(saved).not.toBeNull();
    expect(host.textContent).toContain("desmontada");
  });

  test("inventário não tem mais a seção de desmontar", async () => {
    const player = makePlayer();
    const host = await render(
      <InventoryPanel player={player} />
    );
    expect(host.textContent).toContain("INVENTÁRIO");
    expect(host.textContent).not.toContain("Cards duplicados");
    expect(host.textContent).not.toContain("Desmontar");
    // Save saiu do inventário para a página de user (24/12).
    expect(host.textContent).not.toContain("Exportar save");
    expect(host.textContent).not.toContain("Importar save");
  });
});
