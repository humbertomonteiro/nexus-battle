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
  supportName,
  SUPPORT_TYPES,
} from "../services/SupportSquad";
import { SupportIcon, type SupportIconKind } from "../../ui/icons";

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

describe("fase 9: nomes e ícones do suporte", () => {
  test("oito tipos com nome próprio e ícone SVG distinto", async () => {
    expect(SUPPORT_TYPES.map((type) => type.name)).toEqual([
      "Disparo Elemental",
      "Quebra",
      "Muralha",
      "Restauração",
      "Debuff Elemental",
      "Ritmo",
      "Impulso",
      "Ajuste",
    ]);
    const { host } = await renderWithSave(() => (
      <>
        {SUPPORT_TYPES.map((type) => (
          <SupportIcon key={type.id} kind={type.id as SupportIconKind} />
        ))}
      </>
    ));
    const drawings = [...host.querySelectorAll("svg")].map(
      (svg) => svg.innerHTML
    );
    expect(drawings).toHaveLength(8);
    expect(new Set(drawings).size).toBe(8);
    // Nome do suporte, nunca a categoria.
    expect(supportName(makeSupportConfig(byName("Storm"), 0)!)).toBe(
      "Disparo Elemental"
    );
    expect(
      supportName(makeSupportConfig(byName("Lykara"), 0, { stat: "def" })!)
    ).toBe("Ajuste · Defesa");
  });
});

describe("fase 9: telas da esquadra", () => {
  test("início: tipo primeiro, depois só quem tem o suporte", async () => {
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
    expect(host.textContent).toContain("Qual suporte?");
    // Detalhe escondido: categoria só aparece no clique do ?.
    expect(host.textContent).not.toContain("Categoria Projeção");
    await clickLabel(host, "Detalhes de Disparo Elemental");
    expect(host.textContent).toContain("Categoria Projeção");

    await clickLabel(host, "Escolher suporte Disparo Elemental");
    expect(host.textContent).toContain("quem faz?");
    // Ajuste do Humberto (29/12): principal nem aparece nas opções.
    expect(
      host.querySelector(
        '[aria-label="Ignis, principal, não pode ser suporte"]'
      )
    ).toBeNull();
    expect(
      host.querySelector('[aria-label="Escolher Ignis para Disparo Elemental"]')
    ).toBeNull();
    // Quem não tem Projeção nem aparece na lista.
    expect(
      host.querySelector('[aria-label="Escolher Jeneryn para Disparo Elemental"]')
    ).toBeNull();

    await clickLabel(host, "Escolher Storm para Disparo Elemental");
    expect(getPlayer().supportSquad[0]?.nexianName).toBe("Storm");
    expect(host.textContent).toContain("Disparo Elemental");
    expect(host.textContent).toContain("Storm · Disparo Elemental no suporte 1");

    // O outro slot mostra o nexian em uso bloqueado, com o texto
    // combinado.
    await clickLabel(host, "Suporte 2 vazio. Escolher suporte");
    await clickLabel(host, "Escolher suporte Disparo Elemental");
    const blocked = host.querySelector(
      '[aria-label="Storm, suporte em uso em outro nexian"]'
    ) as HTMLButtonElement;
    expect(blocked.disabled).toBe(true);
    expect(host.textContent).toContain("Suporte em uso em outro nexian");
  });

  test("Habilidades: Debuff Elemental é tipo próprio do Campo", async () => {
    const { host, getPlayer } = await renderWithSave((player, createPlayer) => (
      <SkillPanel player={player} createPlayer={createPlayer} />
    ));
    await clickText(host, "Suporte");
    await clickLabel(host, "Suporte 1 vazio. Escolher suporte");
    await clickLabel(host, "Escolher suporte Debuff Elemental");
    await clickLabel(host, "Escolher Jeneryn para Debuff Elemental");

    const support = getPlayer().supportSquad[0];
    expect(support?.nexianName).toBe("Jeneryn");
    expect(support?.skill.category).toBe("field");
    expect(support?.fieldAction).toBe("debuff");
    // Sem escolher variante, entra a habilidade mais forte dele.
    expect(supportLevel(support!.skill)).toBe(8);
    expect(host.textContent).toContain("Debuff Elemental");
  });

  test("Ajuste escolhe o atributo antes do nexian", async () => {
    const { host, getPlayer } = await renderWithSave((player, createPlayer) => (
      <SkillPanel player={player} createPlayer={createPlayer} />
    ));
    await clickText(host, "Suporte");
    await clickLabel(host, "Suporte 2 vazio. Escolher suporte");
    await clickLabel(host, "Escolher suporte Ajuste");
    expect(host.textContent).toContain("Ajuste de quê?");
    await clickLabel(host, "Ajuste de Defesa");
    await clickLabel(host, "Escolher Lykara para Ajuste");
    expect(getPlayer().supportSquad[1]?.stat).toBe("def");
    expect(host.textContent).toContain("Ajuste · Defesa");
  });
});
