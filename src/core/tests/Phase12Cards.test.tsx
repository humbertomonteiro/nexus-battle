import React, { act } from "react";
import { createRoot } from "react-dom/client";
import Card from "../../components/Card";
import { ALL_CARDS, cardByName } from "../../data/NexianCards";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { CardManager } from "../services/CardManager";
import { EffectManager } from "../services/EffectManager";
import { isCorruptedCard, type NexianCard } from "../types/CardsTypes";
import type { NexianProps, Skill } from "../types/NexianTypes";
import type { Stats, StatType } from "../types/Types";

/**
 * Fase 1.2 (Humberto, 23/12): card hover/metal sounds, activation
 * flight to the slot, details card smaller and stable on hover, and
 * an audit that every one of the 41 cards' effects really applies.
 *
 * Audit finding fixed here: critical chance and elemental resistance
 * are percentage-point stats (base 3-16). Card "+20% de crítico"
 * used to multiply that tiny base (8 -> 10) and "+15% de
 * resistência" on base 3 rounded back to 3 — several cards did
 * almost nothing. Percentage changes on those two stats now add as
 * points, exactly as the card text promises.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const BASE: Stats = {
  hp: 200,
  hpMax: 200,
  physicalAtk: 20,
  elementalAtk: 20,
  def: 20,
  vel: 20,
  agility: 20,
  critical: 10,
  resistanceElemental: 5,
  accuracy: 100,
};

const skill: Skill = {
  name: "Golpe",
  animation: "physical",
  damage: 10,
  element: "physical",
  grade: 0,
  category: "physical",
  turnCooldown: 0,
  effect: {
    name: "Golpe",
    chance: 0,
    statsChanges: [],
    duration: 0,
    target: "enemy",
    description: "",
  },
};

function freshNexian(): Nexian {
  const props: NexianProps = {
    name: "Ignis",
    people: "drakony",
    element: "fire",
    secondaryElement: "lightning",
    stats: { ...BASE },
    skills: [skill, skill, skill, skill, skill],
    evolutionRequirements: [2, 3, 4].map((stage) => ({
      stage,
      level: stage * 10,
      synergy: 100,
      drop: "Essência",
      newStats: { ...BASE, hp: 260, hpMax: 260 },
    })),
    activeEffects: [],
    stage: 1,
    level: 1,
    exp: 0,
    synergy: 0,
  };
  return new Nexian(props);
}

function freshSetup(card: NexianCard) {
  const nexian = freshNexian();
  const playerProps: PlayerProps = {
    id: "p1",
    name: "Humberto",
    bag: [],
    cardsAcquired: [card],
    deckBattle: [card],
    nexiansAcquired: [],
    nexianSquad: [nexian],
    mana: 10,
  };
  const player = new Player(playerProps);
  const effects = new EffectManager();
  const manager = new CardManager(player, nexian, effects);
  return { nexian, player, effects, manager };
}

/** Expected effective stat after a card, per the promised text. */
function expectedStat(card: NexianCard, stat: StatType): number {
  const changes = card.statsChanges.filter((c) => c.stat === stat);
  const pctTotal = changes
    .filter((c) => c.type === "percentage")
    .reduce((sum, c) => sum + c.value, 0);
  const fixedTotal = changes
    .filter((c) => c.type === "fixed")
    .reduce((sum, c) => sum + c.value, 0);
  if (stat === "critical" || stat === "resistanceElemental") {
    return Math.max(0, Math.round(BASE[stat] + pctTotal + fixedTotal));
  }
  const multiplier = Math.min(3, Math.max(0.25, 1 + pctTotal / 100));
  return Math.max(1, Math.round(BASE[stat] * multiplier + fixedTotal));
}

describe("Fase 1.2 — auditoria de efeitos dos 41 cards", () => {
  test("cada card aplica atributos, debuffs, slot, duração e expira", () => {
    expect(ALL_CARDS).toHaveLength(41);
    for (const card of ALL_CARDS) {
      const { nexian, player, effects, manager } = freshSetup(card);
      const hpBefore = nexian.stats.hp;
      const manaBefore = player.mana;

      const result = manager.useCard(card);
      expect({ card: card.name, success: result.success }).toEqual({
        card: card.name,
        success: true,
      });

      const effect = nexian.activeEffects.find((e) => e.cardName === card.name);
      expect(effect).toBeDefined();
      expect(effect!.slot).toBe(card.slot);
      expect(effect!.remainingTurns).toBe(card.durationTurns);
      expect(effect!.twoHanded).toBe(card.twoHanded ?? false);

      // Every promised stat change (buff and debuff) is really on.
      const touched = new Set(card.statsChanges.map((c) => c.stat));
      for (const stat of touched) {
        expect({
          card: card.name,
          stat,
          value: nexian.getEffectiveStat(stat),
        }).toEqual({
          card: card.name,
          stat,
          value: expectedStat(card, stat),
        });
      }

      // Resistance pool (shield) materializes whole.
      if (card.resistancePool) {
        expect(effect!.resistance).toBe(card.resistancePool);
        expect(effect!.resistanceMax).toBe(card.resistancePool);
      }

      // Costs: corrupted pays HP and no mana; normal pays mana.
      if (isCorruptedCard(card)) {
        const hpCost = Math.ceil((BASE.hpMax * (card.hpCostPercent ?? 0)) / 100);
        expect(nexian.stats.hp).toBe(hpBefore - hpCost);
        expect(player.mana).toBe(manaBefore);
        expect(result.hpConsumed).toBe(hpCost);
      } else {
        expect(player.mana).toBe(manaBefore - card.manaCost);
        expect(nexian.stats.hp).toBe(hpBefore);
      }

      // Duration: still on the round before, gone when it ends,
      // and stats return to base after expiry.
      for (let tick = 1; tick < card.durationTurns; tick++) {
        effects.processActiveEffects(nexian);
        expect(
          nexian.activeEffects.some((e) => e.cardName === card.name)
        ).toBe(true);
      }
      effects.processActiveEffects(nexian);
      expect(
        nexian.activeEffects.some((e) => e.cardName === card.name)
      ).toBe(false);
      for (const stat of touched) {
        expect(nexian.getEffectiveStat(stat)).toBe(BASE[stat]);
      }
    }
  });

  test("crítico e resistência somam pontos, não multiplicam a base", () => {
    // Alma Corrompida: +20% de crítico sobre base 10 -> 30, não 12.
    const alma = cardByName("Alma Corrompida")!;
    const a = freshSetup(alma);
    a.manager.useCard(alma);
    expect(a.nexian.getEffectiveStat("critical")).toBe(30);

    // Elmo de Ferro: +15% de resistência sobre base 5 -> 20, não 6.
    const elmo = cardByName("Elmo de Ferro")!;
    const b = freshSetup(elmo);
    b.manager.useCard(elmo);
    expect(b.nexian.getEffectiveStat("resistanceElemental")).toBe(20);
  });

  test("modificadores são consumidos: passiva, elemento, execute, guarda, cura, on-hit", () => {
    const cases: [string, (n: Nexian) => void][] = [
      ["Manoplas do Ímpeto", (n) => expect(n.passiveBoostPercent("drakony")).toBe(50)],
      ["Garras do Dreno", (n) => expect(n.passiveBoostPercent("nharuk")).toBe(50)],
      ["Ferrões de Quitina", (n) => expect(n.passiveBoostPercent("kheprid")).toBe(50)],
      ["Grevas do Instinto", (n) => expect(n.passiveBoostPercent("ferani")).toBe(50)],
      ["Manto da Ilusão", (n) => expect(n.passiveBoostPercent("etheren")).toBe(50)],
      ["Amuleto da Maré", (n) => {
        expect(n.passiveBoostPercent("thalassai")).toBe(50);
        expect(n.healPowerPercent("water")).toBe(20);
      }],
      ["Catalisador Ígneo", (n) => {
        expect(n.elementBoostPercent("fire")).toBe(8);
        expect(n.elementBoostPercent("water")).toBe(0);
      }],
      ["Catalisador Abissal", (n) => expect(n.elementBoostPercent("darkness")).toBe(8)],
      ["Catalisador Primordial", (n) => expect(n.elementBoostPercent("forest")).toBe(8)],
      ["Espada Sombria", (n) => {
        expect(n.executeBonusPercent(40)).toBe(20);
        expect(n.executeBonusPercent(80)).toBe(0);
      }],
      ["Coroa de Guerra", (n) => expect(n.amplificationBonusPercent()).toBe(4)],
      ["Armadura de Âncora", (n) => expect(n.amplificationBonusPercent()).toBe(6)],
      ["Armadura Casulo", (n) => expect(n.amplificationBonusPercent()).toBe(4)],
      ["Lâmina Envenenada", (n) => expect(n.onHitRiders()).toHaveLength(1)],
      ["Maça de Impacto", (n) => expect(n.onHitRiders()).toHaveLength(1)],
      ["Lâmina de Forja", (n) => expect(n.onHitRiders()).toHaveLength(1)],
    ];
    for (const [name, check] of cases) {
      const card = cardByName(name)!;
      const { nexian, manager } = freshSetup(card);
      expect(manager.useCard(card).success).toBe(true);
      check(nexian);
    }
  });

  test("escudo absorve antes do HP e corrompida não se destrói", () => {
    const shield = cardByName("Escudo de Ferro")!;
    const s = freshSetup(shield);
    s.manager.useCard(shield);
    const absorbed = s.effects.absorbDefense(s.nexian, 30);
    expect(absorbed.absorbed).toBe(24);
    expect(absorbed.remaining).toBe(6);

    const alma = cardByName("Alma Corrompida")!;
    const c = freshSetup(alma);
    expect(c.manager.useCard(alma).success).toBe(true);
    // Stays in the deck and can materialize again next battle.
    expect(c.player.deckBattle).toContain(alma);
    for (let tick = 0; tick < alma.durationTurns; tick++) {
      c.effects.processActiveEffects(c.nexian);
    }
    c.manager.resetUsedCards();
    c.nexian.stats.hp = BASE.hpMax;
    expect(c.manager.useCard(alma).success).toBe(true);
  });
});

describe("Fase 1.2 — sons de carta", () => {
  test("hover folheia com throttle; metal por tipo; corrompida mais densa; mute silencia", async () => {
    let nodes = 0;
    const param = () => ({
      value: 0,
      setValueAtTime: () => undefined,
      linearRampToValueAtTime: () => undefined,
      exponentialRampToValueAtTime: () => undefined,
    });
    const node = () => ({
      connect: (dest: unknown) => dest,
      start: () => undefined,
      stop: () => undefined,
      gain: param(),
      frequency: param(),
      Q: param(),
      threshold: param(),
      knee: param(),
      ratio: param(),
      attack: param(),
      release: param(),
      type: "",
      buffer: null,
      loop: false,
    });
    class FakeAudioContext {
      currentTime = 0;
      sampleRate = 8000;
      state = "running";
      destination = node();
      createGain = () => node();
      createDynamicsCompressor = () => node();
      createBiquadFilter = () => node();
      createOscillator = () => {
        nodes++;
        return node();
      };
      createBufferSource = () => {
        nodes++;
        return node();
      };
      createBuffer = (_ch: number, len: number) => ({
        getChannelData: () => new Float32Array(len),
      });
      resume = () => Promise.resolve();
    }
    const original = window.AudioContext;
    (window as unknown as { AudioContext: unknown }).AudioContext =
      FakeAudioContext;
    try {
      jest.resetModules();
      const sounds = await import("../../ui/battleSounds");
      sounds.setSoundMuted(false);
      sounds.unlockAudio();

      // Hover: first pass sounds, sweeping repeats are throttled.
      nodes = 0;
      expect(sounds.playCardHoverSound(10_000)).toBe(true);
      const hoverNodes = nodes;
      expect(hoverNodes).toBeGreaterThan(0);
      expect(sounds.playCardHoverSound(10_050)).toBe(false);
      expect(nodes).toBe(hoverNodes);
      expect(sounds.playCardHoverSound(10_300)).toBe(true);

      // Metal use: layered for every type; corrupted adds its pair.
      for (const type of ["weapon", "shield", "armor"] as const) {
        nodes = 0;
        sounds.playCardUseSound(type);
        expect(nodes).toBeGreaterThan(6);
      }
      nodes = 0;
      sounds.playCardUseSound("armor");
      const plain = nodes;
      nodes = 0;
      sounds.playCardUseSound("armor", true);
      expect(nodes).toBeGreaterThan(plain);

      // Mute silences both.
      sounds.setSoundMuted(true);
      nodes = 0;
      expect(sounds.playCardHoverSound(20_000)).toBe(false);
      sounds.playCardUseSound("weapon", true);
      expect(nodes).toBe(0);
      sounds.setSoundMuted(false);
    } finally {
      (window as unknown as { AudioContext: unknown }).AudioContext = original;
    }
  });
});

describe("Fase 1.2 — detalhes estáveis", () => {
  test("card de detalhes usa variante própria, sem scale de preview", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => {
      root.render(<Card card={cardByName("Espada Curta")!} variant="detail" inDeck />);
    });
    const el = host.firstElementChild as HTMLElement;
    expect(el.className).toContain("detail");
    expect(el.style.transform).toBe("");
    act(() => root.unmount());
    host.remove();
  });
});
