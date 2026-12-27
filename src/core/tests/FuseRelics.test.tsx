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
 * Fundir relíquias na forja (Humberto, 27/12): botão escolher
 * igual à criação, lista filtrada pela raridade para evoluir,
 * três sacrifícios da mesma família e raridade, principal em
 * cima, sacrifícios embaixo, tentar com a porcentagem. Legado é
 * escolha: sem joia 40% ou garantido com 3 joias. Garantido não
 * pergunta; risco abre popup de decisão com "não mostrar
 * novamente" e o resultado aparece em popup. Equipada não
 * sacrifica.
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
  test("lista por raridade, três sacrifícios mesma família, funde garantido", async () => {
    const player = makePlayer([
      relic("main", "gauntlet-synergy", "common"),
      relic("s1", "gauntlet-mana", "common"),
      relic("s2", "gauntlet-bond", "common"),
      relic("s3", "gauntlet-synergy", "common"),
      relic("rare-one", "orb-speed", "rare"),
    ]);
    const host = await render(player);
    await clickText(host, "Selecione a relíquia principal");
    // Lista filtrada na raridade escolhida (comum): rara não entra.
    expect(host.textContent).toContain("Manopla da Sinergia");
    expect(host.textContent).not.toContain("Orbe Veloz");
    await clickLabel(host, "Escolher Manopla da Sinergia como principal");
    expect(host.textContent).toContain("COMUM → RARA");
    expect(host.textContent).toContain("Chance de acerto: 100%");
    const tryButton = await clickText(host, "Tentar fundir");
    expect(tryButton.disabled).toBe(true);

    await clickText(host, "Escolher os sacrifícios");
    await clickLabel(host, "Adicionar uma Manopla do Fluxo");
    await clickLabel(host, "Adicionar uma Manopla do Vínculo");
    await clickLabel(host, "Adicionar uma Manopla da Sinergia");
    await clickText(host, "Fechar (3/3)");
    // 100% garantido não pergunta: funde direto e o resultado
    // aparece em popup visível.
    await clickText(host, "Tentar fundir");
    expect(host.textContent).not.toContain("Tentar a fusão?");
    expect(host.textContent).toContain("Fusão deu certo!");
    expect(host.textContent).toContain("subiu para RARA");
    await clickText(host, "Entendi");
    expect(player.relics.owned).toHaveLength(2);
    expect(
      player.relics.owned.find((r) => r.uid === "main")?.rarity
    ).toBe("rare");
  });

  test("rara mostra 60% e lendária escolhe sem joia 40% ou garantido com 3", async () => {
    const player = makePlayer([
      relic("rare-main", "hammer-weapon", "rare"),
      relic("leg-main", "orb-skill", "legendary"),
    ]);
    const host = await render(player);
    await clickText(host, "Selecione a relíquia principal");
    await clickText(host, "RARA");
    await clickLabel(host, "Escolher Martelo de Guerra como principal");
    expect(host.textContent).toContain("Chance de acerto: 60%");
    expect(host.textContent).toContain("principal fica");

    await clickText(host, "Selecione a relíquia principal");
    await clickText(host, "LENDÁRIA");
    await clickLabel(host, "Escolher Orbe de Técnica como principal");
    // Padrão é tentar sem joia: nada gasta sem ele escolher.
    expect(host.textContent).toContain("Chance de acerto: 40%");
    await clickText(host, "Garantir com 3 joias");
    expect(host.textContent).toContain("Chance de acerto: 100%");
    expect(host.textContent).toContain("3 joias (você tem 10)");
    await clickText(host, "Tentar sem joia");
    expect(host.textContent).toContain("Chance de acerto: 40%");
  });

  test("risco abre popup com não mostrar novamente e persiste", async () => {
    const player = makePlayer([
      relic("main", "hammer-weapon", "rare"),
      relic("s1", "hammer-armor", "rare"),
      relic("s2", "hammer-duration", "rare"),
      relic("s3", "hammer-weapon", "rare"),
    ]);
    const host = await render(player);
    await clickText(host, "Selecione a relíquia principal");
    await clickText(host, "RARA");
    await clickLabel(host, "Escolher Martelo de Guerra como principal");
    await clickText(host, "Escolher os sacrifícios");
    const adds = [...host.querySelectorAll("button")].filter((b) =>
      b.getAttribute("aria-label")?.startsWith("Adicionar")
    );
    for (const add of adds)
      await act(async () => {
        (add as HTMLButtonElement).click();
      });
    await clickText(host, "Fechar (3/3)");
    await clickText(host, "Tentar fundir");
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
    // Resultado em popup, sucesso ou falha.
    expect(host.textContent).toMatch(/Fusão deu certo!|A fusão falhou/);
  });

  test("equipada não entra na lista de sacrifícios", async () => {
    const player = makePlayer([
      relic("main", "gauntlet-synergy", "common"),
      relic("equipped", "gauntlet-mana", "common"),
      relic("free", "gauntlet-bond", "common"),
    ]);
    player.equipRelic("gauntlet", "equipped");
    const host = await render(player);
    await clickText(host, "Selecione a relíquia principal");
    await clickLabel(host, "Escolher Manopla da Sinergia como principal");
    await clickText(host, "Escolher os sacrifícios");
    expect(host.textContent).not.toContain("Manopla do Fluxo");
    expect(host.textContent).toContain("Manopla do Vínculo");
  });
});
