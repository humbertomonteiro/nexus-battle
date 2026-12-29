import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexians } from "../../data/NexiansData";
import {
  catalogSkillName,
  equippedSkillName,
  MANIPULATION_STATS,
  normalizeSkillKit,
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

describe("categorias e stats (Guia 3, tabela de partes 28/12)", () => {
  test("cada categoria dá os stats decididos, 3 partes por habilidade", () => {
    const statsOf = (category: EquippedSkill["category"], stat?: EquippedSkill["stat"]) =>
      skillStatBonuses(equipped({ category, stat, grade: 4 })).map((b) => b.stat);
    expect(statsOf("projection")).toEqual(["elementalAtk", "critical"]);
    expect(statsOf("coating")).toEqual(["physicalAtk", "def"]);
    expect(statsOf("construction")).toEqual(["elementalAtk", "physicalAtk", "def"]);
    expect(statsOf("field")).toEqual(["vel", "accuracy", "elementalAtk", "critical"]);
    expect(statsOf("propulsion")).toEqual(["elementalAtk", "physicalAtk", "vel"]);
    expect(MANIPULATION_STATS).toEqual([
      "physicalAtk",
      "elementalAtk",
      "def",
      "resistance",
      "accuracy",
    ]);
    for (const stat of MANIPULATION_STATS)
      expect(statsOf("manipulation", stat)).toEqual([stat]);
  });

  test("parte vale +1/+2/+2+2%/+3+3% e x2/x3 multiplicam a parte", () => {
    const bonusOf = (
      category: EquippedSkill["category"],
      grade: SkillGrade,
      stat: string,
      chosen?: EquippedSkill["stat"]
    ) =>
      skillStatBonuses(equipped({ category, grade, stat: chosen })).find(
        (b) => b.stat === stat
      );
    // Construção grau I: +1 de ATK elemental; Projeção +2;
    // Manipulação +3 (exemplo do Humberto, 28/12).
    expect(bonusOf("construction", 1, "elementalAtk")).toEqual({ stat: "elementalAtk", fixed: 1 });
    expect(bonusOf("projection", 1, "elementalAtk")).toEqual({ stat: "elementalAtk", fixed: 2 });
    expect(bonusOf("manipulation", 1, "elementalAtk", "elementalAtk")).toEqual({ stat: "elementalAtk", fixed: 3 });
    // Grau IV: parte +3/+3%, então x2 = +6/+6% e x3 = +9/+9%.
    expect(bonusOf("projection", 4, "elementalAtk")).toEqual({ stat: "elementalAtk", fixed: 6, percent: 6 });
    expect(bonusOf("coating", 4, "physicalAtk")).toEqual({ stat: "physicalAtk", fixed: 6, percent: 6 });
    expect(bonusOf("manipulation", 4, "def", "def")).toEqual({ stat: "def", fixed: 9, percent: 9 });
    // Parte de crítico/resistência/precisão: +1/+2/+3/+4 pontos.
    expect(bonusOf("projection", 1, "critical")).toEqual({ stat: "critical", fixed: 1 });
    expect(bonusOf("projection", 4, "critical")).toEqual({ stat: "critical", fixed: 4 });
    expect(bonusOf("manipulation", 4, "resistance", "resistance")).toEqual({ stat: "resistance", fixed: 12 });
    expect(bonusOf("manipulation", 4, "accuracy", "accuracy")).toEqual({ stat: "accuracy", fixed: 12 });
    // Propulsão velocidade é meia parte (28/12): ordem, esquiva
    // e ação extra fazem ela valer mais que uma parte comum.
    expect(bonusOf("propulsion", 1, "vel")).toEqual({ stat: "vel", fixed: 1 });
    expect(bonusOf("propulsion", 2, "vel")).toEqual({ stat: "vel", fixed: 1 });
    expect(bonusOf("propulsion", 3, "vel")).toEqual({ stat: "vel", fixed: 1, percent: 1 });
    expect(bonusOf("propulsion", 4, "vel")).toEqual({ stat: "vel", fixed: 2, percent: 2 });
    expect(bonusOf("field", 4, "vel")).toEqual({ stat: "vel", fixed: 3, percent: 3 });
    expect(bonusOf("field", 4, "accuracy")).toEqual({ stat: "accuracy", fixed: 6 });
  });

  test("graus I-II só inteiros; percentual só em atk/def/vel", () => {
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
          equipped({ category, grade, stat: "resistance" })
        )) {
          if (bonus.percent)
            expect(["physicalAtk", "elementalAtk", "def", "vel"]).toContain(bonus.stat);
        }
      }
    }
  });

  test("manipulação antiga de velocidade/crítico migra no save", () => {
    const starter = clone(Nexians[0]).skillKit!;
    const kit = normalizeSkillKit(
      {
        slots: [
          { element: "fire", category: "manipulation", rarity: "common", grade: 1, stat: "vel" },
          { element: "lightning", category: "manipulation", rarity: "common", grade: 1, stat: "critical" },
          { element: "fire", category: "manipulation", rarity: "common", grade: 1, stat: "def" },
          { element: "fire", category: "projection", rarity: "common", grade: 1 },
        ],
      },
      ["fire", "lightning"],
      starter
    );
    expect(kit.slots[0].stat).toBe("accuracy");
    expect(kit.slots[1].stat).toBe("elementalAtk");
    expect(kit.slots[2].stat).toBe("def");
    expect(kit.slots[3].stat).toBeUndefined();
  });

  test("bônus da habilidade entra no stat efetivo, respeitando tetos", () => {
    const player = makePlayer("Ignis");
    const nexian = player.activeNexian;
    // Estágio I: slots 1-2 valem (projeção fogo I + revestimento raio II).
    expect(nexian.skillBonus("critical")).toEqual({ fixed: 1, percent: 0 });
    expect(nexian.skillBonus("elementalAtk")).toEqual({ fixed: 2, percent: 0 });
    expect(nexian.skillBonus("physicalAtk")).toEqual({ fixed: 4, percent: 0 });
    // Slot 4 (lendária IV) ainda fechado: bônus não conta.
    expect(nexian.getEffectiveStat("critical")).toBe(nexian.stats.critical + 1);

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
    // Teto suave (28/12): defesa bruta 68 -> 43,25 efetiva.
    expect(tank.getRawStat("def")).toBe(68);
    expect(tank.getEffectiveStat("def")).toBe(43.25);
    const critter = clone(capped);
    critter.skillKit!.slots = critter.skillKit!.slots.map((s) => ({
      ...s,
      category: "projection" as const,
    }));
    expect(new Nexian(critter).getEffectiveStat("critical")).toBe(31.25);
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
    // Projeção paga +1 de recarga pelo dano 115% (28/12), então
    // até o grau I já espera 2; graus acima somam o perfil.
    for (const grade of [2, 3, 4] as SkillGrade[]) {
      const skill = resolveEquippedSkill(
        "drakony",
        equipped({ element: "lightning", rarity: "elite", grade }),
        0
      );
      expect(skill.turnCooldown).toBe(
        SKILLS.cooldownByGrade[grade] + SKILLS.categoryCooldownBonus.projection
      );
    }
    expect(
      resolveEquippedSkill("drakony", equipped({ grade: 1 }), 0).turnCooldown
    ).toBe(2);
    // Categoria sem bônus de recarga: grau I continua recarga 1.
    expect(
      resolveEquippedSkill(
        "drakony",
        equipped({ category: "coating", grade: 1 }),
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
    const result = player.swapSkill(1, "fire", "manipulation", "accuracy", () => 0.1);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.skill.stat).toBe("accuracy");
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
