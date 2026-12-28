import React, { act } from "react";
import { createRoot } from "react-dom/client";
import FuseRelicsPanel from "../../pages/Dashboard/components/DuoScreens/FuseRelicsPanel";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { emptyEconomy } from "../services/Economy";
import type { OwnedRelic, RelicState } from "../services/Relics";
import { starterCards } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";

/**
 * Fundir relíquias na forja (Humberto, 27/12 noite): círculo
 * grande no centro é a principal e o selecionador (mostrador
 * das receitas), três círculos menores embaixo já em tela mas
 * desativados sem principal, selecionador de sacrifícios com
 * qualquer relíquia da mesma raridade (27/12 noite, valores e
 * grau próprios por cópia) escolhe os três e fecha,
 * botão só com os três e chance acima: 85/50/30%, Legado
 * garantido com 3 joias. Risco abre popup de decisão com
 * "não mostrar novamente"; animação de brilho/falha antes do
 * resultado em popup. Equipada não sacrifica.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const relic = (
  uid: string,
  defId: string,
  rarity: OwnedRelic["rarity"]
): OwnedRelic => ({ uid, defId, rarity });

function makePlayer(
  owned: OwnedRelic[],
  extra: Partial<PlayerProps> = {}
): Player {
  const relics: RelicState = {
    owned,
    equipped: { gauntlet: null, hammer: null, orb: null },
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
    economy: { ...emptyEconomy(0), jewels: 10 },
    relics,
    ...extra,
  });
}

async function render(player: Player): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <FuseRelicsPanel player={player} createPlayer={() => undefined} />
    );
  });
  return host;
}

async function clickLabel(host: HTMLElement, label: string) {
  const button = [...host.querySelectorAll("button")].find((candidate) =>
    candidate.getAttribute("aria-label")?.includes(label)
  );
  expect(button).toBeTruthy();
  await act(async () => {
    (button as HTMLButtonElement).click();
  });
}

async function waitFuseAnimation() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 2700));
  });
}

async function clickText(host: HTMLElement, text: string) {
  const button = [...host.querySelectorAll("button")].find((candidate) =>
    candidate.textContent?.includes(text)
  );
  expect(button).toBeTruthy();
  await act(async () => {
    (button as HTMLButtonElement).click();
  });
  return button as HTMLButtonElement;
}

describe("fundir relíquias na forja", () => {
  test("círculos em tela, selecionador filtrado fecha nos três, funde a 85%", async () => {
    const player = makePlayer([
      relic("main", "gauntlet-synergy", "common"),
      // Qualquer família da mesma raridade sacrifica (27/12).
      relic("s1", "hammer-weapon", "common"),
      relic("s2", "orb-element", "common"),
      relic("s3", "gauntlet-synergy", "common"),
      relic("rare-one", "orb-strength", "rare"),
    ]);
    const host = await render(player);
    // Três círculos menores já em tela, desativados sem principal.
    const sacrificeCircles = [...host.querySelectorAll("button")].filter(
      (b) => b.getAttribute("aria-label")?.startsWith("Escolher sacrifício")
    );
    expect(sacrificeCircles).toHaveLength(3);
    expect(
      sacrificeCircles.every((b) => (b as HTMLButtonElement).disabled)
    ).toBe(true);
    expect(host.textContent).toContain("85%");
    await clickLabel(host, "Escolher a relíquia principal");
    // Lista filtrada na raridade escolhida (comum): rara não entra.
    expect(host.textContent).toContain("Manopla da Sinergia");
    expect(host.textContent).not.toContain("Orbe da Força");
    await clickLabel(host, "Escolher Manopla da Sinergia");
    expect(host.textContent).toContain("COMUM → RARA");
    expect(host.textContent).toContain("Chance de acerto: 85%");
    const tryButton = [...host.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Fundir (0/3)")
    ) as HTMLButtonElement;
    expect(tryButton.disabled).toBe(true);

    await clickLabel(host, "Escolher sacrifício 1");
    await clickLabel(host, "Adicionar Martelo de Guerra");
    await clickLabel(host, "Adicionar Orbe do Elemento");
    await clickLabel(host, "Adicionar Manopla da Sinergia");
    // Escolheu os três: o selecionador fecha sozinho.
    expect(host.textContent).not.toContain("Selecionador de sacrifícios");
    expect(host.textContent).not.toContain("Fechar (3/3)");
    // 85% é risco: pergunta antes; resultado pode falhar, então
    // força o sucesso desligando o aviso e tentando até subir
    // não serve — aqui só confere popup + animação + resultado.
    await clickText(host, "Fundir (3/3)");
    expect(host.textContent).toContain("Tentar a fusão?");
    const confirm = [...host.querySelectorAll("button")].filter((b) =>
      b.textContent?.includes("Tentar fundir")
    );
    await act(async () => {
      (confirm[confirm.length - 1] as HTMLButtonElement).click();
    });
    await waitFuseAnimation();
    expect(host.textContent).toMatch(/Fusão deu certo!|A fusão falhou/);
    if (host.textContent?.includes("Fusão deu certo!")) {
      expect(host.textContent).toContain("subiu para RARA");
    }
    await clickText(host, "Entendi");
    // Sacrifícios consumidos nos dois desfechos; principal fica.
    expect(player.relics.owned).toHaveLength(2);
    expect(player.relics.owned.find((r) => r.uid === "main")).toBeTruthy();
  });

  test("rara mostra 50% e lendária escolhe sem joia 30% ou garantido com 3", async () => {
    const player = makePlayer([
      relic("rare-main", "hammer-weapon", "rare"),
      relic("leg-main", "orb-element", "legendary"),
    ]);
    const host = await render(player);
    // Três círculos menores já em tela, desativados sem principal.
    const sacrificeCircles = [...host.querySelectorAll("button")].filter(
      (b) => b.getAttribute("aria-label")?.startsWith("Escolher sacrifício")
    );
    expect(sacrificeCircles).toHaveLength(3);
    expect(
      sacrificeCircles.every((b) => (b as HTMLButtonElement).disabled)
    ).toBe(true);
    expect(host.textContent).toContain("85%");
    await clickLabel(host, "Escolher a relíquia principal");
    await clickLabel(host, "Filtrar RARA");
    await clickLabel(host, "Escolher Martelo de Guerra");
    expect(host.textContent).toContain("Chance de acerto: 50%");
    expect(host.textContent).toContain("principal fica");

    await clickLabel(host, "Trocar principal");
    await clickLabel(host, "Filtrar LENDÁRIA");
    await clickLabel(host, "Escolher Orbe do Elemento");
    // Padrão é tentar sem joia: nada gasta sem ele escolher.
    expect(host.textContent).toContain("Chance de acerto: 30%");
    await clickText(host, "Garantir com 3 joias");
    expect(host.textContent).toContain("Chance de acerto: 100%");
    expect(host.textContent).toContain("3 joias (você tem 10)");
    await clickText(host, "Tentar sem joia");
    expect(host.textContent).toContain("Chance de acerto: 30%");
  });

  test("risco abre popup com não mostrar novamente e persiste", async () => {
    const player = makePlayer([
      relic("main", "hammer-weapon", "rare"),
      relic("s1", "hammer-armor", "rare"),
      relic("s2", "hammer-duration", "rare"),
      relic("s3", "hammer-weapon", "rare"),
    ]);
    const host = await render(player);
    // Três círculos menores já em tela, desativados sem principal.
    const sacrificeCircles = [...host.querySelectorAll("button")].filter(
      (b) => b.getAttribute("aria-label")?.startsWith("Escolher sacrifício")
    );
    expect(sacrificeCircles).toHaveLength(3);
    expect(
      sacrificeCircles.every((b) => (b as HTMLButtonElement).disabled)
    ).toBe(true);
    expect(host.textContent).toContain("85%");
    await clickLabel(host, "Escolher a relíquia principal");
    await clickLabel(host, "Filtrar RARA");
    await clickLabel(host, "Escolher Martelo de Guerra");
    await clickLabel(host, "Escolher sacrifício 1");
    const adds = [...host.querySelectorAll("button")].filter((b) =>
      b.getAttribute("aria-label")?.startsWith("Adicionar")
    );
    for (const add of adds)
      await act(async () => {
        (add as HTMLButtonElement).click();
      });
    await clickText(host, "Fundir (3/3)");
    expect(host.textContent).toContain("Tentar a fusão?");
    expect(host.textContent).toContain("Não mostrar novamente");
    const checkbox = host.querySelector(
      'input[type="checkbox"]'
    ) as HTMLInputElement;
    await act(async () => {
      checkbox.click();
    });
    // Confirmar dentro do popup (o botão da tela também diz igual).
    const confirm = [...host.querySelectorAll("button")].filter(
      (b) => b.textContent?.includes("Tentar fundir")
    );
    await act(async () => {
      (confirm[confirm.length - 1] as HTMLButtonElement).click();
    });
    expect(player.fuseWarningDisabled).toBe(true);
    expect(player.toDTO().fuseWarningDisabled).toBe(true);
    expect(player.toProps().fuseWarningDisabled).toBe(true);
    // Animação de brilho/falha, depois resultado em popup.
    await waitFuseAnimation();
    expect(host.textContent).toMatch(/Fusão deu certo!|A fusão falhou/);
  });

  test("equipada não entra na lista de sacrifícios", async () => {
    const player = makePlayer([
      relic("main", "gauntlet-synergy", "common"),
      relic("equipped", "hammer-weapon", "common"),
      relic("free", "orb-element", "common"),
    ]);
    player.equipRelic("hammer", "equipped");
    const host = await render(player);
    // Três círculos menores já em tela, desativados sem principal.
    const sacrificeCircles = [...host.querySelectorAll("button")].filter(
      (b) => b.getAttribute("aria-label")?.startsWith("Escolher sacrifício")
    );
    expect(sacrificeCircles).toHaveLength(3);
    expect(
      sacrificeCircles.every((b) => (b as HTMLButtonElement).disabled)
    ).toBe(true);
    expect(host.textContent).toContain("85%");
    await clickLabel(host, "Escolher a relíquia principal");
    await clickLabel(host, "Escolher Manopla da Sinergia");
    await clickLabel(host, "Escolher sacrifício 1");
    expect(host.textContent).not.toContain("Martelo de Guerra");
    expect(host.textContent).toContain("Orbe do Elemento");
  });
});
