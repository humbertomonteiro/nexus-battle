import React, { act } from "react";
import { createRoot } from "react-dom/client";
import LibraryPanel from "../../pages/Dashboard/components/LibraryPanel";
import InventoryPanel from "../../pages/Dashboard/components/InventoryPanel";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { cardByName, starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Biblioteca no Inventário (Humberto, 24-25/12): todos os cards
 * para visualizar, desmontar duplicada junto da carta. Última
 * cópia e as dos decks nunca desmontam.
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

describe("desmontar na biblioteca", () => {
  test("ícone só na duplicada, aviso com ? e desmonta virando material", async () => {
    const player = makePlayer();
    let saved: PlayerProps | null = null;
    const host = await render(
      <LibraryPanel
        player={player}
        createPlayer={(props) => {
          saved = props;
        }}
      />
    );

    const buttons = host.querySelectorAll(
      'button[aria-label^="Desmontar uma cópia sobrando"]'
    );
    expect(buttons).toHaveLength(1);
    expect(buttons[0].getAttribute("aria-label")).toContain("Espada Curta");
    expect(host.textContent).toContain("1 sobrando");

    // Ícone sem texto escrito, igual ao deck.
    expect(buttons[0].textContent?.trim()).toBe("");

    await act(async () => {
      (buttons[0] as HTMLButtonElement).click();
    });
    // Aviso de confirmação com "?" explicando, igual ao deck.
    expect(host.textContent).toContain(
      "Deseja realmente desmontar esse card?"
    );
    const help = host.querySelector(
      'button[aria-label="O que é desmontar"]'
    ) as HTMLButtonElement;
    expect(help).toBeTruthy();
    await act(async () => { help.click(); });
    expect(host.textContent).toContain("material de forja");

    const confirm = [...host.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Desmontar"
    ) as HTMLButtonElement;
    await act(async () => { confirm.click(); });

    expect(
      player.cardsAcquired.filter((c) => c.name === "Espada Curta")
    ).toHaveLength(1);
    expect(player.economy.materials["metal-common"]).toBe(2);
    expect(saved).not.toBeNull();
    expect(host.textContent).toContain("desmontada");
  });

  test("inventário abre nos Cards; materiais sem desmontar/save", async () => {
    const player = makePlayer();
    const host = await render(
      <InventoryPanel player={player} />
    );
    expect(host.textContent).toContain("INVENTÁRIO");
    expect(host.textContent).toContain("TODOS OS CARDS");
    expect(host.textContent).toContain("Não obtido");
    const forgeButton = [...host.querySelectorAll("button")].find((b) =>
      b.textContent?.trim() === "Equipamentos"
    ) as HTMLButtonElement;
    await act(async () => { forgeButton.click(); });
    expect(host.textContent).toContain("Armas e escudos");
    expect(host.textContent).not.toContain("Cards duplicados");
    expect(host.textContent).not.toContain("Desmontar");
    // Save saiu do inventário para a página de user (24/12).
    expect(host.textContent).not.toContain("Exportar save");
    expect(host.textContent).not.toContain("Importar save");
  });
});
