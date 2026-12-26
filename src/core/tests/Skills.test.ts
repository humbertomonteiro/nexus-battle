import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexians } from "../../data/NexiansData";
import {
  catalogSkillName,
  equippedSkillName,
  MANIPULATION_STATS,
  resolveEquippedSkill,
  SKILL_CATEGORIES,
  SKILLS,
  skillStatBonuses,
} from "../services/Skills";
import { applyElementalEffect } from "../services/ElementalEffects";
import { BattleActor } from "../services/BattleActor";
import { PassiveManager } from "../services/PassiveManager";
import { EffectManager } from "../services/EffectManager";
import { migrateSavedPlayer } from "../services/SaveMigration";
import { emptyEconomy } from "../services/Economy";
import type { EquippedSkill, SkillGrade } from "../types/NexianTypes";

// Habilidades do nexian (Humberto, 25/12): elemento + categoria +
// grau (Guia 3), raridade limita grau e sobe a chance do efeito
// elemental, essência sobe grau, cristal troca, kit só nos
// elementos do nexian, cura forte só thalassai, DEV sem contaminar.

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

function makePlayer(
  nexianName = "Ignis",
  materials: Record<string, number> = {},
  devAllCards = false
): Player {
  const template = clone(Nexians.find((n) => n.name === nexianName)!);
  const props: PlayerProps = {
    id: "p1",
    name: "Humberto",
    nexianSquad: [new Nexian(template)],
    nexiansAcquired: [template],
    deckBattle: [],
    cardsAcquired: [],
    mana: 0,
    bag: [],
    economy: { ...emptyEconomy(), materials },
    devAllCards,
  };
  return new Player(props);
}

const equipped = (partial: Partial<EquippedSkill>): EquippedSkill => ({
  element: "fire",
  category: "projection",
  rarity: "common",
  grade: 1,
  ...partial,
});

describe("categorias e stats (Guia 3)", () => {
  test("cada categoria dá os stats decididos", () => {
    const statsOf = (category: EquippedSkill["category"], stat?: EquippedSkill["stat"]) =>
      skillStatBonuses(equipped({ category, stat, grade: 4 })).map((b) => b.stat);
    expect(statsOf("projection")).toEqual(["critical", "elementalAtk"]);
    expect(statsOf("coating")).toEqual(["resistance", "def"]);
    expect(statsOf("construction")).toEqual(["elementalAtk", "physicalAtk", "def", "resistance"]);
    expect(statsOf("field")).toEqual(["vel", "accuracy", "elementalAtk", "critical"]);
    expect(statsOf("propulsion")).toEqual(["critical", "physicalAtk", "elementalAtk", "vel"]);
    for (const stat of MANIPULATION_STATS)
      expect(statsOf("manipulation", stat)).toEqual([stat]);
  });

  test("propulsão dá velocidade abaixo do Campo, especialista nela", () => {
    const velOf = (category: EquippedSkill["category"], grade: SkillGrade) =>
      skillStatBonuses(equipped({ category, grade })).find((b) => b.stat === "vel");
    // Inteiros I-II, percentual contido III-IV (Humberto, 26/12).
    expect(velOf("propulsion", 1)).toEqual({ stat: "vel", fixed: 1 });
    expect(velOf("propulsion", 2)).toEqual({ stat: "vel", fixed: 1 });
    expect(velOf("propulsion", 3)).toEqual({ stat: "vel", fixed: 1, percent: 1 });
    expect(velOf("propulsion", 4)).toEqual({ stat: "vel", fixed: 1, percent: 2 });
    for (const grade of [2, 3, 4] as SkillGrade[]) {
      const campo = velOf("field", grade)!;
      const propulsao = velOf("propulsion", grade)!;
      expect(propulsao.fixed).toBeLessThan(campo.fixed);
      expect(propulsao.percent ?? 0).toBeLessThanOrEqual(campo.percent ?? 0);
    }
  });

  test("construção protege e campo bate, abaixo dos especialistas", () => {
    const bonusOf = (
      category: EquippedSkill["category"],
      grade: SkillGrade,
      stat: string
    ) =>
      skillStatBonuses(equipped({ category, grade })).find((b) => b.stat === stat);
    // Construção def/res: inteiros I-II, def percentual contido
    // III-IV, sempre abaixo do Revestimento (Humberto, 26/12).
    expect(bonusOf("construction", 1, "def")).toEqual({ stat: "def", fixed: 1 });
    expect(bonusOf("construction", 4, "def")).toEqual({ stat: "def", fixed: 1, percent: 2 });
    expect(bonusOf("construction", 4, "resistance")).toEqual({ stat: "resistance", fixed: 2 });
    // Campo ATK elemental abaixo de Projeção e Construção.
    expect(bonusOf("field", 1, "elementalAtk")).toEqual({ stat: "elementalAtk", fixed: 1 });
    expect(bonusOf("field", 4, "elementalAtk")).toEqual({ stat: "elementalAtk", fixed: 2, percent: 2 });
    for (const grade of [1, 2, 3, 4] as SkillGrade[]) {
      for (const stat of ["def", "resistance"]) {
        const construcao = bonusOf("construction", grade, stat)!;
        const revestimento = bonusOf("coating", grade, stat)!;
        // Igual só no grau I de defesa (+1, mínimo inteiro);
        // abaixo do especialista em todo o resto.
        expect(construcao.fixed + (construcao.percent ?? 0)).toBeLessThanOrEqual(
          revestimento.fixed + (revestimento.percent ?? 0)
        );
        if (!(grade === 1 && stat === "def"))
          expect(construcao.fixed + (construcao.percent ?? 0)).toBeLessThan(
            revestimento.fixed + (revestimento.percent ?? 0)
          );
      }
      const campo = bonusOf("field", grade, "elementalAtk")!;
      for (const specialist of ["projection", "construction"] as const) {
        const spec = bonusOf(specialist, grade, "elementalAtk")!;
        expect(campo.fixed + (campo.percent ?? 0)).toBeLessThanOrEqual(
          spec.fixed + (spec.percent ?? 0)
        );
      }
    }
  });

  test("graus I-II só inteiros; III-IV percentual contido", () => {
    for (const category of SKILL_CATEGORIES) {
      for (const grade of [1, 2] as SkillGrade[]) {
        for (const bonus of skillStatBonuses(
          equipped({ category, grade, stat: "elementalAtk" })
        )) {
          expect(Number.isInteger(bonus.fixed)).toBe(true);
          expect(bonus.percent ?? 0).toBe(0);
        }
      }
      for (const grade of [3, 4] as SkillGrade[]) {
        for (const bonus of skillStatBonuses(
          equipped({ category, grade, stat: "elementalAtk" })
        )) {
          expect(bonus.percent ?? 0).toBeLessThanOrEqual(3);
          // Percentual só em atk/def/vel; pontos nunca multiplicam.
          if (bonus.percent)
            expect(["physicalAtk", "elementalAtk", "def", "vel"]).toContain(bonus.stat);
        }
      }
    }
  });

  test("manipulação fica abaixo da categoria especializada", () => {
    const total = (skill: EquippedSkill, stat: string) =>
      skillStatBonuses(skill)
        .filter((b) => b.stat === stat)
        .reduce((sum, b) => sum + b.fixed + (b.percent ?? 0), 0);
    const specialist: Record<string, EquippedSkill["category"]> = {
      critical: "projection",
      resistance: "coating",
      def: "coating",
      vel: "field",
      accuracy: "field",
      elementalAtk: "construction",
      physicalAtk: "construction",
    };
    for (const stat of MANIPULATION_STATS) {
      const manipulation = total(
        equipped({ category: "manipulation", stat, grade: 4 }),
        stat
      );
      const specialized = total(
        equipped({ category: specialist[stat], grade: 4 }),
        stat
      );
      expect(manipulation).toBeLessThan(specialized);
    }
  });

  test("bônus da habilidade entra no stat efetivo, respeitando tetos", () => {
    const player = makePlayer("Ignis");
    const nexian = player.activeNexian;
    // Estágio I: slots 1-2 valem (projeção fogo I + revestimento raio II).
    expect(nexian.skillBonus("critical")).toEqual({ fixed: 2, percent: 0 });
    expect(nexian.skillBonus("resistance")).toEqual({ fixed: 3, percent: 0 });
    // Slot 4 (lendária IV) ainda fechado: bônus não conta.
    expect(nexian.skillBonus("physicalAtk").fixed).toBe(0);
    expect(nexian.getEffectiveStat("critical")).toBe(nexian.stats.critical + 2);

    const capped = clone(Nexians[0]);
    capped.stage = 3;
    capped.stats.def = 49;
    capped.stats.critical = 49;
    capped.skillKit = {
      slots: [0, 1, 2, 3].map(() => ({
        element: "fire" as const,
        category: "coating" as const,
        rarity: "legendary" as const,
        grade: 4 as const,
      })),
    };
    const tank = new Nexian(capped);
    expect(tank.getEffectiveStat("def")).toBe(50);
    const critter = clone(capped);
    critter.skillKit!.slots = critter.skillKit!.slots.map((s) => ({
      ...s,
      category: "projection" as const,
    }));
    expect(new Nexian(critter).getEffectiveStat("critical")).toBe(50);
  });
});

describe("raridade, grau e efeito elemental", () => {
  test("raridade limita o grau: comum não chega ao IV, lendária chega", () => {
    expect(SKILLS.gradeCapByRarity).toEqual({
      common: 2,
      rare: 3,
      legendary: 4,
      elite: 4,
    });
  });

  test("chance do efeito elemental: base, rara +10, lendária +20, elite garante", () => {
    const attacker = new Nexian(clone(Nexians[0]));
    const defender = new Nexian(clone(Nexians[1]));
    const roll = (rarity: EquippedSkill["rarity"], random: number) => {
      const spy = jest.spyOn(Math, "random").mockReturnValue(random);
      const skill = resolveEquippedSkill(
        "drakony",
        equipped({ rarity, grade: rarity === "common" ? 2 : 4 }),
        0
      );
      const result = applyElementalEffect(
        new EffectManager(),
        attacker,
        defender,
        skill,
        10
      );
      spy.mockRestore();
      return result.procced;
    };
    // Fogo base 25%: rolagem 0.30 falha na comum, passa na rara (35%)
    // e na lendária (45%); elite garante mesmo com 0.99.
    expect(roll("common", 0.3)).toBe(false);
    expect(roll("rare", 0.3)).toBe(true);
    expect(roll("legendary", 0.44)).toBe(true);
    expect(roll("legendary", 0.46)).toBe(false);
    expect(roll("elite", 0.99)).toBe(true);
  });

  test("elite nunca abaixo de 2 de cooldown, qualquer grau (Humberto, 26/12)", () => {
    // O caso dele: raio elite grau I eletrocutava todos os rounds.
    const eliteI = resolveEquippedSkill(
      "drakony",
      equipped({ element: "lightning", rarity: "elite", grade: 1 }),
      0
    );
    expect(eliteI.name).toBe("Projeção de Raio elite I");
    expect(eliteI.turnCooldown).toBe(2);
    // Graus acima já esperam mais; o piso não encurta nada.
    for (const grade of [2, 3, 4] as SkillGrade[]) {
      const skill = resolveEquippedSkill(
        "drakony",
        equipped({ element: "lightning", rarity: "elite", grade }),
        0
      );
      expect(skill.turnCooldown).toBe(SKILLS.cooldownByGrade[grade]);
    }
    // Sem elite, grau I continua recarga 1.
    expect(
      resolveEquippedSkill("drakony", equipped({ grade: 1 }), 0).turnCooldown
    ).toBe(1);
    expect(
      resolveEquippedSkill(
        "drakony",
        equipped({ rarity: "legendary", grade: 1 }),
        0
      ).turnCooldown
    ).toBe(1);
  });

  test("efeito da habilidade separado do efeito do elemento", () => {
    const skill = resolveEquippedSkill("drakony", equipped({ grade: 4, rarity: "legendary" }), 0);
    // Sem efeito próprio de chance herdado do kit antigo.
    expect(skill.effect.statsChanges).toEqual([]);
    expect(skill.effect.chance).toBe(0);
    expect(skill.statBonuses!.length).toBeGreaterThan(0);
    expect(skill.elementalChanceBonus).toBe(20);
  });
});

describe("cura forte só thalassai", () => {
  test("manipulação de água cura só no thalassai", () => {
    const slot = equipped({ element: "water", category: "manipulation", grade: 2 });
    expect(resolveEquippedSkill("thalassai", slot, 1).healPercent).toBe(15);
    const ferani = resolveEquippedSkill("ferani", slot, 1);
    expect(ferani.healPercent).toBeUndefined();
    expect(ferani.damage).toBeGreaterThan(0);
  });

  test("roster: só Nerys tem cura; floresta/luz mantêm efeito leve", () => {
    for (const nexian of Nexians) {
      const heals = nexian.skills.filter((s) => s.healPercent);
      if (nexian.name === "Nerys") expect(heals).toHaveLength(1);
      else expect(heals).toHaveLength(0);
    }
  });
});

describe("subir grau com essência e trocar com cristal", () => {
  test("essência sobe o grau e é gasta do save real", () => {
    const player = makePlayer("Ignis", { "elemental-essence": 3 });
    const result = player.upgradeSkill(0);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.skill.grade).toBe(2);
      expect(result.cost).toBe(1);
    }
    expect(player.realEconomy.materials["elemental-essence"]).toBe(2);
    // Comum no grau II é o teto: não sobe mais.
    const capped = player.upgradeSkill(0);
    expect(capped.ok).toBe(false);
    expect(player.realEconomy.materials["elemental-essence"]).toBe(2);
  });

  test("sem essência não sobe", () => {
    const player = makePlayer("Ignis", {});
    expect(player.upgradeSkill(0).ok).toBe(false);
    expect(player.activeNexian.effectiveSkillKit!.slots[0].grade).toBe(1);
  });

  test("troca custa cristal do elemento novo, sorteia raridade, grau volta ao I", () => {
    const player = makePlayer("Ignis", { "crystal-lightning": 1 });
    const result = player.swapSkill(0, "lightning", "field", undefined, () => 0.9);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.skill.element).toBe("lightning");
      expect(result.skill.category).toBe("field");
      expect(result.skill.rarity).toBe("legendary"); // 0.90 cai nos 14%
      expect(result.skill.grade).toBe(1);
      expect(equippedSkillName(result.skill)).toBe("Campo de Raio lendário I");
    }
    expect(player.realEconomy.materials["crystal-lightning"]).toBeUndefined();
  });

  test("kit só monta dentro dos elementos do nexian", () => {
    const player = makePlayer("Ignis", { "crystal-water": 5 });
    const result = player.swapSkill(0, "water", "projection");
    expect(result.ok).toBe(false);
    expect(player.realEconomy.materials["crystal-water"]).toBe(5);
  });

  test("manipulação guarda o atributo escolhido", () => {
    const player = makePlayer("Ignis", { "crystal-fire": 1 });
    const result = player.swapSkill(1, "fire", "manipulation", "vel", () => 0.1);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.skill.stat).toBe("vel");
      expect(result.skill.rarity).toBe("common");
    }
  });
});

describe("DEV não contamina o save real", () => {
  test("subir, trocar e ajustar no DEV só mexem no kit DEV", () => {
    const player = makePlayer("Ignis", { "elemental-essence": 2 }, true);
    expect(player.upgradeSkill(0).ok).toBe(true);
    expect(player.swapSkill(1, "fire", "field", undefined, () => 0.99).ok).toBe(true);
    expect(player.setDevSkill(2, { rarity: "elite", grade: 4 })).toBe(true);

    const nexian = player.activeNexian;
    // Kit DEV mudou...
    expect(nexian.effectiveSkillKit!.slots[0].grade).toBe(2);
    expect(nexian.effectiveSkillKit!.slots[2].rarity).toBe("elite");
    // ...kit real e saldos reais, não.
    expect(nexian.skillKit!.slots[0].grade).toBe(1);
    expect(nexian.skillKit!.slots[1].category).toBe("coating");
    expect(player.realEconomy.materials["elemental-essence"]).toBe(2);

    player.setDevAllCards(false);
    expect(nexian.effectiveSkillKit!.slots[0].grade).toBe(1);
    expect(nexian.skills[1].name).toBe("Projeção de Fogo I");
  });

  test("ajuste DEV direto é recusado com a chave desligada", () => {
    const player = makePlayer("Ignis", {}, false);
    expect(player.setDevSkill(0, { rarity: "elite" })).toBe(false);
  });
});

describe("migração de save antigo", () => {
  const oldSave = {
    id: "old",
    name: "Humberto",
    mana: 1,
    bag: [],
    battleWins: 7,
    nexianSquad: [
      {
        name: "Lykara", level: 9, exp: 40, stage: 2, synergy: 12,
        stats: { hp: 150, hpMax: 170, physicalAtk: 33, elementalAtk: 29, def: 31, vel: 37, critical: 6, resistance: 4, accuracy: 100 },
        skills: [], activeEffects: [],
      },
    ],
    nexiansAcquired: [],
    cardsAcquired: [],
    deckBattle: [],
  };

  test("save sem kit ganha o kit inicial sem perder progresso", () => {
    const migrated = migrateSavedPlayer(clone(oldSave));
    const lykara = migrated.nexianSquad[0];
    expect(lykara.level).toBe(9);
    expect(lykara.stage).toBe(2);
    expect(lykara.skillKit!.slots).toHaveLength(4);
    expect(lykara.skillKit!.slots.map((s) => s.grade)).toEqual([1, 2, 3, 4]);
    expect(migrated.battleWins).toBe(7);
  });

  test("kit salvo é preservado; slot inválido volta ao inicial", () => {
    const save = clone(oldSave) as Record<string, unknown>;
    (save.nexianSquad as Record<string, unknown>[])[0].skillKit = {
      slots: [
        { element: "earth", category: "field", rarity: "elite", grade: 4 },
        { element: "fire", category: "projection", rarity: "rare", grade: 3 },
        { element: "forest", category: "manipulation", rarity: "common", grade: 4, stat: "vel" },
        { element: "forest", category: "coating", rarity: "legendary", grade: 4 },
      ],
    };
    const migrated = migrateSavedPlayer(save);
    const slots = migrated.nexianSquad[0].skillKit!.slots;
    expect(slots[0]).toMatchObject({ element: "earth", rarity: "elite", grade: 4 });
    // Fogo não é elemento da Lykara: volta ao slot inicial.
    expect(slots[1].element).toBe("forest");
    // Comum não passa do grau II, mesmo salvo errado.
    expect(slots[2].grade).toBe(2);
    expect(slots[3].grade).toBe(4);
  });
});

describe("kit inicial do roster", () => {
  test("4 slots nos elementos do nexian, raridade respeita o grau", () => {
    for (const nexian of Nexians) {
      const kit = nexian.skillKit!;
      expect(kit.slots).toHaveLength(4);
      const elements = [nexian.element, nexian.secondaryElement].filter(Boolean);
      for (const slot of kit.slots) {
        expect(elements).toContain(slot.element);
        expect(slot.grade).toBeLessThanOrEqual(SKILLS.gradeCapByRarity[slot.rarity]);
      }
      expect(kit.slots.map((s) => s.rarity)).toEqual([
        "common", "common", "rare", "legendary",
      ]);
    }
  });

  test("nomes duplicados mantêm cooldown próprio por slot", () => {
    const props = clone(Nexians[0]);
    props.stage = 3;
    props.skillKit = {
      slots: [0, 1, 2, 3].map(() => ({
        element: "fire" as const,
        category: "projection" as const,
        rarity: "rare" as const,
        grade: 3 as const,
      })),
    };
    const nexian = new Nexian(props);
    const ids = nexian.skills.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(nexian.skills[1].name).toBe(nexian.skills[2].name);
  });
});


describe("Campo sem dano (Humberto, 26/12)", () => {
  const fieldSkill = (rarity: EquippedSkill["rarity"], grade: SkillGrade) =>
    resolveEquippedSkill(
      "drakony",
      equipped({ category: "field", rarity, grade }),
      0
    );

  test("comum/rara: sem dano, buff de área, sem limpeza nem cura", () => {
    for (const [rarity, grade] of [["common", 2], ["rare", 3]] as const) {
      const skill = fieldSkill(rarity, grade);
      expect(skill.damage).toBe(0);
      expect(skill.animation).toBe("support");
      expect(skill.turnCooldown).toBe(SKILLS.fieldDurationByGrade[grade] + 1);
      expect(skill.field?.cleanse).toBe(false);
      expect(skill.field?.healPercent).toBeUndefined();
      expect(skill.field?.elementalEffectDamagePercent).toBeGreaterThan(0);
      expect(skill.effect.description).toContain("sem dano");
    }
  });

  test("lendária/elite: limpa negativos e cura leve, elite mais forte", () => {
    const legendary = fieldSkill("legendary", 4);
    const elite = fieldSkill("elite", 4);
    expect(legendary.field?.cleanse).toBe(true);
    expect(legendary.field?.healPercent).toBe(8);
    expect(elite.field?.cleanse).toBe(true);
    expect(elite.field?.healPercent).toBe(10);
    // Cura leve do Campo fica abaixo da cura thalassai grau IV.
    expect(elite.field!.healPercent!).toBeLessThan(SKILLS.thalassaiHealByGrade[4]);
  });

  test("em batalha: buff entra, lendária limpa e cura, sem dano direto", () => {
    const attacker = new Nexian(clone(Nexians[0])); // Ignis
    const defender = new Nexian(clone(Nexians[1])); // Storm
    attacker.stats.hp = attacker.stats.hpMax - 40;
    const effects = new EffectManager();
    effects.applyEffect(
      {
        name: "Queimadura", target: "enemy", duration: 2, chance: 100,
        kind: "status", negative: true, hpPerTurn: true,
        description: "teste",
        statsChanges: [{ stat: "hp", value: -1.5, type: "percentage" }],
      },
      attacker
    );
    const hpBefore = attacker.stats.hp;
    const defenderHp = defender.stats.hp;
    const actor = new BattleActor(effects, new PassiveManager());
    const result = actor.attack(attacker, defender, fieldSkill("legendary", 4));
    expect(result.finalDamage).toBe(0);
    expect(defender.stats.hp).toBe(defenderHp);
    expect(attacker.stats.hp).toBeGreaterThan(hpBefore);
    expect(attacker.activeEffects.some((e) => e.name === "Queimadura")).toBe(false);
    const campo = attacker.activeEffects.find((e) => e.name === "Campo ativo");
    expect(campo?.elementalEffectDamagePercent).toBe(25);
    expect(attacker.elementalEffectDamagePercent()).toBe(25);
    expect(result.messages.join(" ")).toContain("buff de área");
  });

  test("buff do Campo aumenta o dano do efeito elemental (queimadura)", () => {
    const attacker = new Nexian(clone(Nexians[0]));
    const defender = new Nexian(clone(Nexians[1]));
    const effects = new EffectManager();
    const actor = new BattleActor(effects, new PassiveManager());
    actor.attack(attacker, defender, fieldSkill("common", 2));
    // Elite fire projection garante queimadura; com Campo ativo
    // (+15% grau II) o DoT sai maior que o -2,5% base da elite.
    const eliteFire = resolveEquippedSkill(
      "drakony",
      equipped({ category: "projection", rarity: "elite", grade: 4 }),
      1
    );
    const proc = applyElementalEffect(effects, attacker, defender, eliteFire, 10);
    expect(proc.procced).toBe(true);
    const burn = defender.activeEffects.find((e) => e.name === "Queimadura");
    expect(burn?.statsChanges[0].value).toBeCloseTo(-2.5 * 1.15);
  });
});

describe("nome da habilidade e duração do Campo (Humberto, 26/12)", () => {
  test("nome = categoria + elemento + raridade + grau, comum sem raridade", () => {
    expect(catalogSkillName("water", "field", "rare", 3)).toBe("Campo de Água raro III");
    expect(catalogSkillName("fire", "projection", "legendary", 3)).toBe("Projeção de Fogo lendário III");
    expect(catalogSkillName("lightning", "coating", "elite", 4)).toBe("Revestimento de Raio elite IV");
    expect(catalogSkillName("fire", "propulsion", "common", 2)).toBe("Propulsão de Fogo II");
  });

  test("Campo dura mais que as outras e a recarga passa da duração", () => {
    for (const grade of [1, 2, 3, 4] as SkillGrade[]) {
      const skill = resolveEquippedSkill(
        "drakony",
        equipped({ category: "field", rarity: "legendary", grade }),
        0
      );
      expect(skill.field?.durationRounds).toBe(grade <= 2 ? 3 : 4);
      expect(skill.turnCooldown).toBe(skill.field!.durationRounds + 1);
      expect(skill.effect.description).toContain(
        `(${skill.field!.durationRounds} rounds)`
      );
    }
  });
});
