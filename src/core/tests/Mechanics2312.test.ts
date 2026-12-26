import { ALL_CARDS, cardByName } from "../../data/NexianCards";
import { Nexians } from "../../data/NexiansData";
import { Battle } from "../entities/Battle";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import type { PlayerProps } from "../entities/Player";
import { BattleActor } from "../services/BattleActor";
import { CardManager, cardSynergyGain } from "../services/CardManager";
import { EffectManager } from "../services/EffectManager";
import { PassiveManager } from "../services/PassiveManager";
import type { NexianCard } from "../types/CardsTypes";
import type { Skill } from "../types/NexianTypes";

function freshNexian(index = 0): Nexian {
  return new Nexian(JSON.parse(JSON.stringify(Nexians[index])));
}

function playerWith(card: NexianCard, nexian = freshNexian()): Player {
  return new Player({
    id: "p1",
    name: "Teste",
    nexianSquad: [nexian],
    deckBattle: [card],
    cardsAcquired: [card],
    nexiansAcquired: [],
    bag: [],
    mana: 10,
  });
}

function skill(partial: Partial<Skill>): Skill {
  return {
    name: "Teste",
    animation: "projectile",
    damage: 10,
    element: "fire",
    effect: {
      name: "SemEfeito",
      statsChanges: [],
      duration: 1,
      chance: 100,
      description: "teste",
      target: "enemy",
    },
    turnCooldown: 0,
    grade: 1,
    category: "projection",
    ...partial,
  };
}

function battleProps(name: string, vel: number, deck: NexianCard[] = []): PlayerProps {
  const props = JSON.parse(JSON.stringify(Nexians[0]));
  props.name = `${name}Nex`;
  props.stats.vel = vel;
  props.stats.physicalAtk = 0;
  props.skills[0] = skill({ name: "Golpe Fraco", damage: 1, grade: 0, category: "coating", animation: "physical" });
  const nexian = new Nexian(props);
  return {
    id: name,
    name,
    mana: 0,
    nexianSquad: [nexian],
    nexiansAcquired: [nexian],
    cardsAcquired: deck,
    deckBattle: deck,
    bag: [],
    humanLevel: 0,
  };
}

describe("mecânicas 23/12", () => {
  test("duração mínima 4, exceto faixa barata rara/lendária e absurdas (2-3)", () => {
    const short = ALL_CARDS.filter((c) => c.durationTurns < 4);
    for (const card of short) {
      expect(card.durationTurns).toBeGreaterThanOrEqual(2);
      const cheapBand =
        (card.rarity === "rare" && card.manaCost === 2) ||
        (card.rarity === "legendary" && card.manaCost <= 4);
      expect(cheapBand || card.rarity === "corrupted").toBe(true);
    }
    expect(short.length).toBeGreaterThanOrEqual(6);
  });

  test("escudo absorve por resistência, sem buff positivo", () => {
    for (const card of ALL_CARDS.filter((c) => c.cardType === "shield")) {
      expect(card.statsChanges.some((c) => c.value > 0)).toBe(false);
      expect(card.resistancePool).toBeGreaterThan(0);
    }
    expect(cardByName("Escudo de Ferro")!.resistancePool).toBe(24);
    expect(cardByName("Escudo de Metal Pesado")!.resistancePool).toBe(48);
    expect(cardByName("Égide do Castelo")!.resistancePool).toBe(72);

    const nexian = freshNexian();
    const defBefore = nexian.getEffectiveStat("def");
    const shield = cardByName("Escudo de Ferro")!;
    const manager = new CardManager(playerWith(shield, nexian), nexian, new EffectManager());
    manager.useCard(shield, nexian);
    expect(nexian.getEffectiveStat("def")).toBe(defBefore);
    expect(manager.getEquipped()[0].resistance).toBe(24);
    expect(manager.getEquipped()[0].resistanceMax).toBe(24);
  });

  test("atk físico e elemental escalam habilidades e mãos separadas", () => {
    const attacker = freshNexian();
    attacker.stats.physicalAtk = 10;
    attacker.stats.elementalAtk = 40;
    const actor = new BattleActor(new EffectManager(), new PassiveManager());
    expect(actor.estimateDamage(attacker, skill({ grade: 0, category: "coating", animation: "physical" }), 0)).toBe(20);
    expect(actor.estimateDamage(attacker, skill({ grade: 2, category: "coating", animation: "physical" }), 0)).toBe(20);
    // 40 de ATK elemental + 10 da técnica + 1 do bônus de categoria
    // da Projeção equipada no slot 1 (habilidades, 25/12).
    expect(actor.estimateDamage(attacker, skill({ grade: 1, category: "projection" }), 0)).toBe(51);
    expect(BattleActor.attackStatFor(skill({ category: "construction", animation: "construction" }))).toBe("elementalAtk");

    const physicalWeapon = ALL_CARDS.find((c) => c.slot === "rightHand" && c.attackKind === "physical")!;
    const elementalWeapon = ALL_CARDS.find((c) => c.slot === "leftHand" && c.attackKind === "elemental")!;
    expect(physicalWeapon).toBeDefined();
    expect(elementalWeapon).toBeDefined();
    expect(physicalWeapon.statsChanges.some((c) => c.stat === "physicalAtk" && c.value > 0)).toBe(true);
    expect(elementalWeapon.statsChanges.some((c) => c.stat === "elementalAtk" && c.value > 0)).toBe(true);
  });

  test("sem desgaste por pressão: só crítico derruba duração (25/12)", () => {
    const weakNexian = freshNexian();
    const weakEffects = new EffectManager();
    const shield = cardByName("Escudo de Metal Pesado")!;
    const weakManager = new CardManager(playerWith(shield, weakNexian), weakNexian, weakEffects);
    weakManager.useCard(shield, weakNexian);
    const weak = weakEffects.absorbDefense(weakNexian, 10);
    expect(weak.absorbed).toBe(10);
    expect(weak.wear).toBe(0);
    expect(weakManager.getEquipped()[0].remainingTurns).toBe(4);

    const strongNexian = freshNexian();
    const strongEffects = new EffectManager();
    const strongManager = new CardManager(playerWith(shield, strongNexian), strongNexian, strongEffects);
    strongManager.useCard(shield, strongNexian);
    const strong = strongEffects.absorbDefense(strongNexian, 40, { criticalMultiplier: 1.5 });
    expect(strong.absorbed).toBe(40);
    expect(strong.wear).toBe(0);
    expect(strongManager.getEquipped()[0].remainingTurns).toBe(4);
  });

  test("reação só abre com mana; usar fecha a janela e resolve o golpe", () => {
    // Sem esquiva/crítico sorteados: o teste é da janela de reação.
    const random = jest.spyOn(Math, "random").mockReturnValue(0.99);
    try {
    const shield = cardByName("Escudo de Ferro")!; // custo 1
    const noMana = new Battle(battleProps("A", 18), battleProps("B", 10, [shield]));
    const declaredNoMana = noMana.executeSkillAction("player1", noMana.getAvailableSkills("player1")[0]);
    expect(declaredNoMana.pendingReaction).toBeUndefined();

    const battle = new Battle(battleProps("A", 18), battleProps("B", 10, [shield]));
    battle.executePassAction("player1");
    battle.executePassAction("player2"); // round 2: B tem mana
    battle.executePassAction("player1");
    // Volta a A no round seguinte com B tendo mana guardada.
    battle.executePassAction("player2");
    const declared = battle.executeSkillAction("player1", battle.getAvailableSkills("player1")[0]);
    expect(declared.pendingReaction).toBe(true);
    const hpBefore = battle.getBattleState().player2.activeNexian.stats.hp;
    const resolved = battle.resolveReaction("player2", { type: "reactive", card: shield });
    expect(resolved.success).toBe(true);
    expect(resolved.pendingReaction).toBeUndefined();
    expect(battle.getPendingReaction()).toBeNull();
    expect(resolved.defenseAbsorbed).toBeGreaterThan(0);
    expect(battle.getBattleState().player2.activeNexian.stats.hp).toBe(hpBefore);
    } finally {
      random.mockRestore();
    }
  });

  test("carta gera sinergia por raridade e mana; corrompida pelo HP", () => {
    expect(cardSynergyGain(cardByName("Peitoral Leve")!)).toBe(11); // comum 1
    expect(cardSynergyGain(cardByName("Passos Sincronizados")!)).toBe(13); // comum 2
    expect(cardSynergyGain(cardByName("Espada Sombria")!)).toBe(15); // rara barata 2
    expect(cardSynergyGain(cardByName("Maça de Impacto")!)).toBe(19); // rara 4
    expect(cardSynergyGain(cardByName("Égide do Castelo")!)).toBe(19); // lendária barata 3
    expect(cardSynergyGain(cardByName("Espada Colossal")!)).toBe(21); // lendária barata 4
    expect(cardSynergyGain(cardByName("Alma Corrompida")!)).toBe(13); // 25% HP
    expect(cardSynergyGain(cardByName("Vínculo Maligno")!)).toBe(15); // 35% HP
    // Nenhuma carta consome ou escala com sinergia.
    for (const card of ALL_CARDS) {
      expect(card.description.toLowerCase()).not.toContain("proporcional à sinergia");
      expect(cardSynergyGain(card)).toBeGreaterThan(0);
    }
    expect(cardByName("Escudo de Basalto")!.resistancePool).toBe(40);
  });

  test("materializar soma a sinergia da carta na dupla", () => {
    const peitoral = cardByName("Peitoral Leve")!;
    const battle = new Battle(
      battleProps("A", 18, [peitoral]),
      battleProps("B", 10)
    );
    const result = battle.executeCardAction("player1", peitoral);
    expect(result.success).toBe(true);
    expect(result.messages.join(" ")).toContain("+11 de sinergia");
    expect(battle.getBattleState().battleSynergy.player1).toBe(11);
  });
});
