import React, { act } from "react";
import { createRoot } from "react-dom/client";
import RelicPanel from "../../pages/Dashboard/components/DuoScreens/RelicPanel";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { emptyEconomy } from "../services/Economy";
import type { OwnedRelic, RelicState } from "../services/Relics";
import { starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Relíquias do alquimista (Humberto, 28/12): três slots
 * redondos iguais ao principal do Fundir, cada um o próprio
 * selecionador já filtrado pelo slot; sem lista embaixo.
 * Melhorar grau com Fragmento de Relíquia + moedas. Legado
 * Grau II/III abre anexo para Legado da mesma categoria.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const relic = (
  uid: string,
  defId: string,
  rarity: OwnedRelic["rarity"],
  rolls?: OwnedRelic["rolls"]
): OwnedRelic => ({ uid, defId, rarity, ...(rolls ? { rolls } : {}) });

function makePlayer(extra: Partial<PlayerProps> = {}): Player {
  const relics: RelicState = {
    owned: [
      relic("main", "hammer-duration", "legacy", { primary: 14, percent: 11 }),
      relic("annex", "hammer-duration", "legacy", { primary: 12, percent: 11 }),
      relic("other", "hammer-weapon", "legacy", { primary: 30, percent: 18 }),
      relic("gauntlet", "gauntlet-synergy", "rare", { primary: 9 }),
      relic("orb", "orb-element", "common", { primary: 2 }),
      relic("orb-legacy", "orb-element", "legacy", { primary: 12, percent: 8 }),
    ],
    equipped: { gauntlet: null, hammer: "main", orb: null },
    annexed: { gauntlet: [null, null], hammer: [null, null], orb: [null, null] },
    devOwned: [],
    consumedDevUids: [],
  };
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
    economy: {
      ...emptyEconomy(0),
      coins: 5000,
      materials: { "relic-fragment": 10 },
    },
    relics,
    ...extra,
  });
}

async function render(player: Player): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<RelicPanel player={player} createPlayer={() => undefined} />);
  });
  return host;
}

async function clickLabel(host: HTMLElement, label: string) {
  const button = [...document.querySelectorAll("button")].find((candidate) =>
    candidate.getAttribute("aria-label")?.includes(label)
  );
  expect(button).toBeTruthy();
  await act(async () => {
    (button as HTMLButtonElement).click();
  });
  return button as HTMLButtonElement;
}

describe("relíquias do alquimista", () => {
  beforeEach(() => { document.body.innerHTML = ""; });
  test("três círculos, sem lista; seletor do slot só mostra o tipo", async () => {
    const player = makePlayer();
    const host = await render(player);
    expect(document.body.textContent).toContain("Selecionar Manopla");
    expect(document.body.textContent).toContain("Selecionar Orbe");
    expect(document.body.textContent).toContain("Martelo Duradouro");
    // Grau no selo circular meio fora do círculo (28/12).
    expect(document.querySelector('[data-grade-badge="2"]')).toBeTruthy();
    // Raridade no selo circular à esquerda, igual ao grau (28/12).
    expect(document.querySelector("[data-rarity-badge]")).toBeTruthy();
    // Sem lista de coleção embaixo dos slots (28/12).
    expect(document.querySelector('[aria-label="Coleção de relíquias"]')).toBeNull();
    expect(document.body.textContent).not.toContain("Manopla da Sinergia");

    await clickLabel(host, "Escolher Manopla");
    expect(document.body.textContent).toContain("Manopla da Sinergia");
    expect(document.body.textContent).not.toContain("Orbe do Elemento");
    await clickLabel(host, "Equipar Manopla da Sinergia");
    expect(player.relics.equipped.gauntlet).toBe("gauntlet");
  });

  test("Legado Grau II abre um anexo; seletor Legado da mesma categoria, outra família entra", async () => {
    const player = makePlayer();
    const host = await render(player);
    // Segundo anexo fechado até o Grau III.
    const locked = [...document.querySelectorAll("button")].find((b) =>
      b.getAttribute("aria-label")?.includes("Anexo 2 abre no Grau III")
    ) as HTMLButtonElement;
    expect(locked.disabled).toBe(true);
    // Anexo fechado também mostra o grau que abre no selo.
    expect(locked.querySelector('[data-grade-badge="3"]')).toBeTruthy();

    await clickLabel(host, "Escolher anexo 1");
    expect(document.body.textContent).toContain("mesma categoria");
    // Martelo de Guerra (outra família, mesma categoria) entra
    // no anexo (28/12); outra categoria não aparece.
    expect(
      [...document.querySelectorAll("button")].some((b) =>
        b.getAttribute("aria-label")?.startsWith("Anexar Martelo de Guerra")
      )
    ).toBe(true);
    expect(
      [...document.querySelectorAll("button")].some((b) =>
        b.getAttribute("aria-label")?.startsWith("Anexar Orbe")
      )
    ).toBe(false);
    await clickLabel(host, "Anexar Martelo Duradouro");
    expect(player.relics.annexed.hammer[0]).toBe("annex");
  });

  test("melhorar grau pelo botão gasta fragmento e moedas", async () => {
    const player = makePlayer();
    const host = await render(player);
    await clickLabel(host, "Melhorar grau de Martelo Duradouro");
    const main = player.relics.owned.find((r) => r.uid === "main")!;
    expect(main.rolls!.primary).toBeGreaterThan(14);
    expect(player.realEconomy.coins).toBeLessThan(5000);
    expect(player.realEconomy.materials["relic-fragment"] ?? 0).toBeLessThan(10);
  });
});
