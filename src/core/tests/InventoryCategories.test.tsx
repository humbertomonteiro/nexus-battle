import React, { act } from "react";
import { createRoot } from "react-dom/client";
import InventoryPanel from "../../pages/Dashboard/components/InventoryPanel";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { emptyEconomy } from "../services/Economy";
import { starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Inventário por categorias (Humberto, 24-25/12; 28/12): menu
 * direito em linhas (Cards / Equipamentos / Nexian /
 * Relíquias), botão de uso encaminhando para
 * forja/habilidades/relíquias e filtros por ícone no topo do
 * centro; item nunca visto não aparece, conhecido zerado fica.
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
        "vigor-crystal": 7,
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
  const button = [...host.querySelectorAll("button")].find(
    (candidate) => candidate.textContent?.trim() === label
  );
  expect(button).toBeTruthy();
  await act(async () => {
    (button as HTMLButtonElement).click();
  });
}

describe("inventário por categorias", () => {
  test("forja em duas colunas, sem revelar item nunca visto", async () => {
    const host = await render(<InventoryPanel player={makePlayer()} />);
    // Abre nos Cards (biblioteca), filtros por ícone no topo
    // do centro (28/12); materiais na porta da forja.
    expect(host.textContent).toContain("TODOS OS CARDS");
    expect(
      host.querySelector('[aria-label="Filtros da biblioteca"]')
    ).toBeTruthy();
    expect(host.querySelector("[data-card-icon-filter]")).toBeTruthy();
    await clickCategory(host, "Equipamentos");

    // Manual é a primeira opção do menu direito (31/12).
    const categories = [
      ...host.querySelectorAll("[data-inventory-category]"),
    ].map((button) => button.getAttribute("data-inventory-category"));
    expect(categories[0]).toBe("manual");
    expect(host.textContent).toContain("Cards");
    expect(host.textContent).toContain("Equipamentos");
    expect(host.textContent).toContain("Nexian");
    expect(host.textContent).toContain("Relíquias");
    expect(host.textContent).toContain("Armas e escudos");
    expect(host.textContent).toContain("Melhorar e criar");
    expect(host.textContent).toContain("Armadura");
    // Explicação longa atrás do ?, não na tela.
    expect(host.textContent).not.toContain("Aqui é só consulta: veja");
    expect(host.textContent).toContain("Metal Básico");
    expect(host.textContent).toContain("×2");
    // Conhecido zerado continua visível como objetivo.
    expect(host.textContent).toContain("Fibra da Árvore Antiga");
    expect(host.textContent).toContain("×0");
    // Nunca vistos não aparecem para o novato.
    expect(host.textContent).not.toContain("Couro Curtido");
    expect(host.textContent).not.toContain("Fragmento Biológico");
  });

  test("itens do nexian: essência em destaque e cristais conhecidos", async () => {
    const host = await render(<InventoryPanel player={makePlayer()} />);
    await clickCategory(host, "Nexian");

    expect(host.textContent).toContain("Essência Elemental");
    // Cristal de Vigor ao lado da essência (Humberto, 25/12).
    expect(host.textContent).toContain("Cristal de Vigor");
    expect(host.textContent).toContain("×7");
    expect(host.textContent).toContain("Treina os atributos do nexian");
    expect(host.textContent).toContain("Cristal Elemental de Fogo");
    expect(host.textContent).toContain("×3");
    expect(host.textContent).toContain("Cristal Elemental de Água");
    expect(host.textContent).toContain("×0");
    expect(host.textContent).not.toContain("Cristal Elemental de Terra");
    expect(host.textContent).not.toContain("Armas e escudos");
  });

  test("relíquias: só consulta, sem espaços de montar", async () => {
    const host = await render(<InventoryPanel player={makePlayer()} />);
    await clickCategory(host, "Relíquias");

    expect(host.textContent).toContain("Relíquias");
    expect(host.textContent).toContain("Nenhuma relíquia ainda");
    // Inventario e so consulta (Humberto, 25/12): montar e na
    // tela do alquimista, aqui nao ha espacos/configuracao.
    expect(host.querySelector('[aria-label="Espaços de relíquia vazios"]')).toBeNull();
    expect(host.textContent).toContain(
      "Consulta — montar, melhorar e anexar é no Alquimista"
    );
  });

  test("botão de uso encaminha conforme a categoria", async () => {
    const targets: string[] = [];
    const host = await render(
      <InventoryPanel player={makePlayer()} onUse={(t) => targets.push(t)} />
    );
    const clickUse = async (label: string) => {
      const button = [...host.querySelectorAll("button")].find((b) =>
        b.textContent?.includes(label)
      );
      expect(button).toBeTruthy();
      await act(async () => {
        (button as HTMLButtonElement).click();
      });
    };
    // Cards abre com botão para a forja.
    await clickUse("Ir para a Forja");
    await clickCategory(host, "Equipamentos");
    await clickUse("Ir para a Forja");
    await clickCategory(host, "Nexian");
    await clickUse("Ver Habilidades");
    await clickCategory(host, "Relíquias");
    await clickUse("Ver Relíquias");
    expect(targets).toEqual(["forge", "forge", "nexian-skills", "relics"]);
  });

  test("manual abre com índice e seção de equipamentos", async () => {
    const host = await render(<InventoryPanel player={makePlayer()} />);
    await clickCategory(host, "Manual");
    expect(host.textContent).toContain("Manual de Batalha");
    expect(
      host.querySelector('[data-manual-section="equipamentos"]')
    ).toBeTruthy();
    const equipment = host.querySelector(
      '[data-manual-section="equipamentos"]'
    ) as HTMLButtonElement;
    await act(async () => equipment.click());
    expect(
      host.querySelector('[data-manual-content="equipamentos"]')
    ).toBeTruthy();
    for (const label of ["Elmo", "Peitoral", "Manoplas", "Perneiras", "Arma", "Escudo"]) {
      expect(host.textContent).toContain(label);
    }
    expect(host.textContent).toContain("anula o desvio das perneiras");
    expect(host.textContent).toContain("mana sobrando");
  });

  test("busca filtra itens fora dos cards", async () => {
    const host = await render(<InventoryPanel player={makePlayer()} />);
    await clickCategory(host, "Equipamentos");
    expect(host.textContent).toContain("Metal Básico");
    const input = host.querySelector(
      'input[aria-label="Buscar item pelo nome"]'
    ) as HTMLInputElement;
    expect(input).toBeTruthy();
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value"
    )?.set;
    await act(async () => {
      setter?.call(input, "fibra");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(host.textContent).toContain("Fibra da Árvore Antiga");
    expect(host.textContent).not.toContain("Metal Básico");
  });
});
