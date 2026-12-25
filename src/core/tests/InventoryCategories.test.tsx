import React, { act } from "react";
import { createRoot } from "react-dom/client";
import InventoryPanel from "../../pages/Dashboard/components/InventoryPanel";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { emptyEconomy } from "../services/Economy";
import { starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Inventário por categorias (Humberto, 24/12): menu direito com
 * Forjar equipamento / Itens do Nexian / Itens do Alquimista;
 * item nunca visto não aparece, conhecido zerado fica apagado.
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
    economy: {
      ...emptyEconomy(0),
      materials: {
        "metal-common": 2,
        "elemental-essence": 1,
        "crystal-fire": 3,
      },
      seenMaterialIds: ["fiber-rare", "elemental-essence", "crystal-water"],
    },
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

async function clickCategory(host: HTMLElement, label: string) {
  const button = [...host.querySelectorAll("button")].find((candidate) =>
    candidate.textContent?.includes(label)
  );
  expect(button).toBeTruthy();
  await act(async () => {
    (button as HTMLButtonElement).click();
  });
}

describe("inventário por categorias", () => {
  test("forja em duas colunas, sem revelar item nunca visto", async () => {
    const host = await render(<InventoryPanel player={makePlayer()} />);
    // Abre nos Cards (biblioteca); materiais na porta da forja.
    expect(host.textContent).toContain("TODOS OS CARDS");
    await clickCategory(host, "Forjar equipamento");

    expect(host.textContent).toContain("Forjar equipamento");
    expect(host.textContent).toContain("Itens do Nexian");
    expect(host.textContent).toContain("Itens do Alquimista");
    expect(host.textContent).toContain("Forjar arma e escudo");
    expect(host.textContent).toContain(
      "Materiais para melhorar e criar armas e escudos"
    );
    expect(host.textContent).toContain("Forjar armadura");
    expect(host.textContent).toContain("Metal Básico");
    expect(host.textContent).toContain("×2");
    // Conhecido zerado continua visível como objetivo.
    expect(host.textContent).toContain("Fibra da Árvore Antiga");
    expect(host.textContent).toContain("×0");
    // Nunca vistos não aparecem para o novato.
    expect(host.textContent).not.toContain("Couro Curtido");
    expect(host.textContent).not.toContain("Fragmento Corrompido");
  });

  test("itens do nexian: essência em destaque e cristais conhecidos", async () => {
    const host = await render(<InventoryPanel player={makePlayer()} />);
    await clickCategory(host, "Itens do Nexian");

    expect(host.textContent).toContain("Essência Elemental");
    expect(host.textContent).toContain("Cristal Elemental de Fogo");
    expect(host.textContent).toContain("×3");
    expect(host.textContent).toContain("Cristal Elemental de Água");
    expect(host.textContent).toContain("×0");
    expect(host.textContent).not.toContain("Cristal Elemental de Terra");
    expect(host.textContent).not.toContain("Forjar arma e escudo");
  });

  test("itens do alquimista: só consulta, sem espaços de montar", async () => {
    const host = await render(<InventoryPanel player={makePlayer()} />);
    await clickCategory(host, "Itens do Alquimista");

    expect(host.textContent).toContain("Relíquias do Alquimista");
    expect(host.textContent).toContain("Nenhuma relíquia ainda");
    // Inventario e so consulta (Humberto, 25/12): montar e na
    // tela do alquimista, aqui nao ha espacos/configuracao.
    expect(host.querySelector('[aria-label="Espaços de relíquia vazios"]')).toBeNull();
    expect(host.textContent).toContain("Montar a build é na tela do alquimista");
  });
});
