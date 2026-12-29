import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { Nexians } from "../../data/NexiansData";
import { starterCards } from "../../data/NexianCards";
import NexianPanel from "../../pages/Dashboard/components/NexianPanel";
import SkillPanel from "../../pages/Dashboard/components/DuoScreens/SkillPanel";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { emptyEconomy } from "../services/Economy";
import { migrateSavedPlayer } from "../services/SaveMigration";
import {
  makeSupportConfig,
  normalizeSupportSquad,
  supportActionKey,
  supportCooldownRounds,
  supportLevel,
} from "../services/SupportSquad";

/**
 * Fase 9 (Humberto, 29/12): esquadra de suportes, configuração
 * apenas. Dois slots no início e em Nexian > Habilidades;
 * principal fora, nexian sem repetir, mesma categoria só com
 * ação/elemento/atributo diferente. Batalha é a Fase 10.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const byName = (name: string) => Nexians.find((entry) => entry.name === name)!;

function makePlayer(extra: Partial<PlayerProps> = {}): Player {
  return new Player({
    id: "1",
    name: "Humberto",
    nexianSquad: [new Nexian(byName("Ignis"))],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [byName("Ignis")],
    cardsAcquired: starterCards,
    humanGender: "male",
    economy: emptyEconomy(0),
    ...extra,
  });
}

async function renderWithSave(
  draw: (player: Player, createPlayer: (props: PlayerProps) => void) => React.ReactNode,
  player = makePlayer()
) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  let current = player;
  const paint = async () => {
    await act(async () => {
      root.render(
        <>
          {draw(current, (props) => {
            current = new Player(props);
            void paint();
          })}
        </>
      );
    });
  };
  await paint();
  return { host, getPlayer: () => current };
}

async function clickLabel(host: HTMLElement, label: string) {
  const button = [...host.querySelectorAll("button")].find(
    (candidate) => candidate.getAttribute("aria-label") === label
  );
  expect(button).toBeTruthy();
  await act(async () => {
    (button as HTMLButtonElement).click();
  });
  return button as HTMLButtonElement;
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

describe("fase 9: modelo da esquadra", () => {
  test("nível próprio sai da raridade + grau; recarga 3, Manipulação 4", () => {
    expect(
      supportLevel({ element: "fire", category: "projection", rarity: "common", grade: 1 })
    ).toBe(1);
    expect(
      supportLevel({ element: "fire", category: "field", rarity: "rare", grade: 3 })
    ).toBe(5);
    expect(
      supportLevel({ element: "fire", category: "field", rarity: "legendary", grade: 4 })
    ).toBe(8);
    expect(
      supportLevel({ element: "fire", category: "projection", rarity: "elite", grade: 4 })
    ).toBe(10);
    expect(supportCooldownRounds("projection")).toBe(3);
    expect(supportCooldownRounds("field")).toBe(3);
    expect(supportCooldownRounds("manipulation")).toBe(4);
  });

  test("Campo guarda a ação e Manipulação guarda o atributo da montagem", () => {
    const field = makeSupportConfig(byName("Jeneryn"), 2, {
      fieldAction: "rhythm",
    })!;
    expect(field.skill.category).toBe("field");
    expect(field.fieldAction).toBe("rhythm");
    expect(supportActionKey(field)).toBe("field:rhythm");

    const manipulation = makeSupportConfig(byName("Lykara"), 0, {
      stat: "def",
    })!;
    expect(manipulation.skill.category).toBe("manipulation");
    expect(manipulation.stat).toBe("def");
    expect(supportActionKey(manipulation)).toBe("manipulation:def");
  });

  test("principal, nexian repetido e mesma ação são recusados com motivo", () => {
    const player = makePlayer();
    const main = makeSupportConfig(byName("Ignis"), 0)!;
    expect(player.setSupport(0, main)).toEqual({
      ok: false,
      reason: "O principal não pode ser suporte.",
    });

    const storm = makeSupportConfig(byName("Storm"), 0)!;
    expect(player.setSupport(0, storm)).toEqual({ ok: true });
    expect(player.setSupport(1, storm)).toEqual({
      ok: false,
      reason: "Suporte em uso em outro nexian.",
    });

    // Campo cura + Campo cura não; cura + debuff pode.
    const heal = makeSupportConfig(byName("Jeneryn"), 2, {
      fieldAction: "restoration",
    })!;
    const heal2 = makeSupportConfig(byName("Nerys"), 3, {
      fieldAction: "restoration",
    })!;
    const debuff = makeSupportConfig(byName("Nerys"), 3, {
      fieldAction: "debuff",
    })!;
    expect(player.setSupport(0, heal)).toEqual({ ok: true });
    expect(player.setSupport(1, heal2).ok).toBe(false);
    expect(player.setSupport(1, debuff)).toEqual({ ok: true });
    expect(player.supportSquad.map((s) => s?.nexianName)).toEqual([
      "Jeneryn",
      "Nerys",
    ]);
    // Salva no DTO e volta no props sem perder a ação.
    expect(player.toDTO().supportSquad?.[1]?.fieldAction).toBe("debuff");
    expect(new Player(player.toProps()).supportSquad).toEqual(
      player.supportSquad
    );
  });

  test("save antigo abre vazio; inválido, principal e repetido caem para vazio", () => {
    expect(normalizeSupportSquad(undefined, "Ignis")).toEqual([null, null]);
    const storm = makeSupportConfig(byName("Storm"), 0)!;
    const main = makeSupportConfig(byName("Ignis"), 0)!;
    expect(normalizeSupportSquad([main, storm], "Ignis")).toEqual([
      null,
      storm,
    ]);
    expect(normalizeSupportSquad([storm, storm], "Ignis")).toEqual([
      storm,
      null,
    ]);
    expect(
      normalizeSupportSquad([{ nexianName: "Kryon" }, "lixo"], "Ignis")
    ).toEqual([null, null]);

    const migrated = migrateSavedPlayer({
      name: "Humberto",
      nexianSquad: [byName("Ignis")],
      nexiansAcquired: [byName("Ignis")],
      cardsAcquired: starterCards,
      deckBattle: starterCards,
    });
    expect(migrated.supportSquad).toEqual([null, null]);
  });
});

describe("fase 9: telas da esquadra", () => {
  test("início tem dois slots à esquerda e a seleção simples salva", async () => {
    const { host, getPlayer } = await renderWithSave((player, createPlayer) => (
      <NexianPanel player={player} createPlayer={createPlayer} />
    ));
    expect(
      host.querySelector('[aria-label="Suporte 1 vazio. Escolher suporte"]')
    ).toBeTruthy();
    expect(
      host.querySelector('[aria-label="Suporte 2 vazio. Escolher suporte"]')
    ).toBeTruthy();

    await clickLabel(host, "Suporte 1 vazio. Escolher suporte");
    const mainOption = host.querySelector(
      '[aria-label="Ignis, principal, não pode ser suporte"]'
    ) as HTMLButtonElement;
    expect(mainOption.disabled).toBe(true);
    expect(host.textContent).toContain("Principal");
    // Primeiro livre já vem escolhido: Storm, Projeção de Raio.
    expect(host.textContent).toContain("Storm · Projeção de Raio");
    await clickText(host, "Salvar suporte");
    expect(getPlayer().supportSquad[0]?.nexianName).toBe("Storm");
    expect(host.textContent).toContain("Storm no suporte 1");

    // O outro slot mostra o nexian em uso bloqueado, com o texto
    // combinado.
    await clickLabel(host, "Suporte 2 vazio. Escolher suporte");
    const blocked = host.querySelector(
      '[aria-label="Storm, suporte em uso em outro nexian"]'
    ) as HTMLButtonElement;
    expect(blocked.disabled).toBe(true);
    expect(host.textContent).toContain("Suporte em uso em outro nexian");
  });

  test("Habilidades tem botão Suporte e configura Campo com ação", async () => {
    const { host, getPlayer } = await renderWithSave((player, createPlayer) => (
      <SkillPanel player={player} createPlayer={createPlayer} />
    ));
    await clickText(host, "Suporte");
    expect(host.textContent).toContain("2 slots ao lado do principal");

    await clickLabel(host, "Suporte 1 vazio. Escolher suporte");
    await clickLabel(host, "Escolher Jeneryn como suporte");
    await clickLabel(host, "Usar Campo de Terra raro III como suporte");
    expect(host.textContent).toContain("Ação do Campo");
    await clickText(host, "Debuff elemental");
    expect(host.textContent).toContain("Jeneryn · Debuff elemental");
    await clickText(host, "Salvar suporte");

    const support = getPlayer().supportSquad[0];
    expect(support?.nexianName).toBe("Jeneryn");
    expect(support?.skill.category).toBe("field");
    expect(support?.fieldAction).toBe("debuff");
    expect(supportLevel(support!.skill)).toBe(5);
  });

  test("Manipulação escolhe o atributo na montagem", async () => {
    const { host, getPlayer } = await renderWithSave((player, createPlayer) => (
      <SkillPanel player={player} createPlayer={createPlayer} />
    ));
    await clickText(host, "Suporte");
    await clickLabel(host, "Suporte 2 vazio. Escolher suporte");
    await clickLabel(host, "Escolher Lykara como suporte");
    await clickLabel(host, "Usar Manipulação de Floresta I como suporte");
    expect(host.textContent).toContain("Atributo do buff");
    await clickText(host, "Defesa");
    await clickText(host, "Salvar suporte");
    expect(getPlayer().supportSquad[1]?.stat).toBe("def");
    expect(host.textContent).toContain("Manipulação · Defesa");
  });
});
