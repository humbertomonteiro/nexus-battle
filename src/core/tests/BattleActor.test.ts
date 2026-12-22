// import { BattleActor } from "../services/BattleActor";
// import { Nexian } from "../entities/Nexian";
// import type { EffectManager } from "../services/EffectManager";
// import type { PassiveManager } from "../services/PassiveManager";
// import type {
//   NexianProps,
//   Skill,
//   EvolutionRequirement,
// } from "../types/NexianTypes";
// import type { Stats, PassiveResult } from "../types/Types";
// import type { ActiveEffect, Effect } from "../types/EffectTypes";

// export class MockPassiveManager {
//   applyElementPassive(
//     trigger: string,
//     nexian: Nexian,
//     skill: Skill,
//     target?: Nexian,
//     messages: string[] = []
//   ): PassiveResult {
//     return { message: "", effectApplied: false };
//   }

//   applyRacePassive(
//     trigger: string,
//     nexian: Nexian,
//     target?: Nexian,
//     finalDamage?: number,
//     messages: string[] = []
//   ): PassiveResult {
//     return { message: "", effectApplied: false };
//   }
// }

// class MockEffectManager {
//   applyEffect(
//     effect: Effect,
//     target: Nexian,
//     messages: string[] = []
//   ): boolean {
//     const activeEffect: ActiveEffect = {
//       ...effect,
//       remainingTurns: effect.duration,
//     };
//     target.setEffects([...target.activeEffects, activeEffect]);
//     messages.push(`💫 Efeito ${effect.name} aplicado em ${target.name}`);
//     return true;
//   }

//   removeNegativeEffects(nexian: Nexian): void {
//     nexian.setEffects(
//       nexian.activeEffects.filter(
//         (effect) => !effect.statsChanges.some((change) => change.value < 0)
//       )
//     );
//   }
// }

// const mockStats: Stats = {
//   hp: 100,
//   hpMax: 100,
//   atk: 10,
//   def: 10,
//   vel: 0,
//   agility: 0,
//   critical: 10,
//   resistanceElemental: 0,
// };

// const mockSkill: Skill = {
//   name: "Ataque Básico",
//   damage: 10,
//   element: "fire",
//   effect: {
//     name: "Damage",
//     statsChanges: [{ stat: "hp", type: "fixed", value: -10 }],
//     duration: 1,
//     chance: 100,
//     description: "Causa dano básico",
//     target: "enemy",
//   },
//   turnCooldown: 0,
// };

// const mockEvolutionRequirements: EvolutionRequirement[] = [
//   {
//     stage: 2,
//     level: 10,
//     drop: "Cristal",
//     newStats: { ...mockStats, hpMax: 150 },
//     synergy: 30,
//   },
//   {
//     stage: 3,
//     level: 10,
//     drop: "Orbe",
//     newStats: { ...mockStats, hpMax: 200 },
//     synergy: 70,
//   },
//   {
//     stage: 4,
//     level: 10,
//     drop: "Essência",
//     newStats: { ...mockStats, hpMax: 250 },
//     synergy: 95,
//   },
// ];

// const defaultNexianProps: NexianProps = {
//   name: "Draco",
//   race: "dragon",
//   stats: mockStats,
//   evolutionRequirements: mockEvolutionRequirements,
//   skills: [mockSkill, mockSkill, mockSkill, mockSkill],
//   uniqueSkill: mockSkill,
//   level: 1,
//   exp: 0,
//   stage: 1,
//   synergy: 0,
//   activeEffects: [],
//   energyUniqueSkill: 0,
//   energyUniqueSkillMax: 6,
// };

// describe("BattleActor", () => {
//   let battleActor: BattleActor;
//   let attacker: Nexian;
//   let target: Nexian;
//   let effectManager: MockEffectManager;
//   let passiveManager: MockPassiveManager;

//   beforeEach(() => {
//     effectManager = new MockEffectManager();
//     passiveManager = new MockPassiveManager();
//     battleActor = new BattleActor(
//       effectManager as EffectManager,
//       passiveManager as PassiveManager
//     );
//     attacker = new Nexian({ ...defaultNexianProps });
//     target = new Nexian({
//       ...defaultNexianProps,
//       name: "Enemy",
//       race: "meca",
//       stats: { ...mockStats, agility: 0, vel: 0 },
//       activeEffects: [],
//     });
//   });

//   describe("processCriticalHit Tests", () => {
//     test("should return multiplier 1 when no critical hit occurs", () => {
//       jest.spyOn(Math, "random").mockReturnValue(0.5); // 0.5 * 100 = 50 >= 10 (criticalChance)
//       const result = (battleActor as any).processCriticalHit(attacker);
//       console.debug(`processCriticalHit result:`, result);
//       expect(result.multiplier).toBe(1);
//       expect(result.message).toBe("");
//     });

//     test("should return multiplier 1.25 when numberRandomCritical < 45", () => {
//       jest.spyOn(Math, "random").mockReturnValue(0.05); // 0.05 * 100 = 5 < 10 (criticalChance) and 5 < 45
//       const result = (battleActor as any).processCriticalHit(attacker);
//       console.debug(`processCriticalHit result:`, result);
//       expect(result.multiplier).toBe(1.25);
//       expect(result.message).toBe(
//         `⚡ CRÍTICO X 1.25! +1 energia e Sinergia aumentada`
//       );
//     });

//     test("should return multiplier 1.5 when 45 <= numberRandomCritical < 65", () => {
//       jest.spyOn(Math, "random").mockReturnValue(0.5); // 0.5 * 100 = 50 < 100 and 50 >= 45, < 65
//       attacker = new Nexian({
//         ...defaultNexianProps,
//         stats: { ...mockStats, critical: 100 },
//       });
//       const result = (battleActor as any).processCriticalHit(attacker);
//       console.debug(`processCriticalHit result:`, result);
//       expect(result.multiplier).toBe(1.5);
//       expect(result.message).toBe(
//         `⚡ CRÍTICO X 1.5! +1 energia e Sinergia aumentada`
//       );
//     });

//     test("should return multiplier 1.75 when 65 <= numberRandomCritical < 85", () => {
//       jest.spyOn(Math, "random").mockReturnValue(0.7); // 0.7 * 100 = 70 < 100 and 70 >= 65, < 85
//       attacker = new Nexian({
//         ...defaultNexianProps,
//         stats: { ...mockStats, critical: 100 },
//       });
//       const result = (battleActor as any).processCriticalHit(attacker);
//       console.debug(`processCriticalHit result:`, result);
//       expect(result.multiplier).toBe(1.75);
//       expect(result.message).toBe(
//         `⚡ CRÍTICO X 1.75! +1 energia e Sinergia aumentada`
//       );
//     });

//     test("should return multiplier 2 when numberRandomCritical >= 85", () => {
//       jest.spyOn(Math, "random").mockReturnValue(0.9); // 0.9 * 100 = 90 < 100 and 90 >= 85
//       attacker = new Nexian({
//         ...defaultNexianProps,
//         stats: { ...mockStats, critical: 100 },
//       });
//       const result = (battleActor as any).processCriticalHit(attacker);
//       console.debug(`processCriticalHit result:`, result);
//       expect(result.multiplier).toBe(2);
//       expect(result.message).toBe(
//         `⚡ CRÍTICO X 2! +1 energia e Sinergia aumentada`
//       );
//     });
//   });

//   describe("Critical Hit Tests", () => {
//     test("should apply critical hit with multiplier 1 (no critical)", () => {
//       const randomValues = [0.8, 0.5, 0.5, 0.5]; // 0.8 for checkEvasion, 0.5 * 100 = 50 >= 10 (no critical)
//       let callCount = 0;
//       jest.spyOn(Math, "random").mockImplementation(() => {
//         const value = randomValues[callCount] || 0.5;
//         console.debug(
//           `Math.random call #${callCount + 1}, returning: ${value}`
//         );
//         callCount++;
//         return value;
//       });
//       const processCriticalHitSpy = jest.spyOn(
//         BattleActor.prototype as any,
//         "processCriticalHit"
//       );
//       const result = battleActor.attack(attacker, target, mockSkill);
//       console.debug("Messages:", result.messages);
//       console.debug(`Final damage: ${result.finalDamage}`);
//       console.debug(
//         `processCriticalHit return:`,
//         processCriticalHitSpy.mock.results[0]?.value
//       );
//       const expectedDamage = Math.max(1, (10 + 10) * 1 * (1 - 10 / 100)); // 18
//       expect(result.finalDamage).toBeCloseTo(expectedDamage);
//       expect(result.messages).not.toContain(expect.stringContaining("CRÍTICO"));
//       expect(result.messages).toContain(
//         `💥 ${attacker.name} usou ${mockSkill.name} e causou ${Math.round(
//           expectedDamage
//         )} de dano em ${target.name}!`
//       );
//       expect(result.energy).toBe(0);
//       expect(target.stats.hp).toBeCloseTo(100 - expectedDamage);
//       expect(attacker.energyUniqueSkill).toBe(1);
//     });

//     test("should apply critical hit with multiplier 1.25", () => {
//       const randomValues = [0.8, 0.05, 0.5, 0.5]; // 0.8 for checkEvasion, 0.05 * 100 = 5 < 10 and 5 < 45
//       let callCount = 0;
//       jest.spyOn(Math, "random").mockImplementation(() => {
//         const value = randomValues[callCount] || 0.5;
//         console.debug(
//           `Math.random call #${callCount + 1}, returning: ${value}`
//         );
//         callCount++;
//         return value;
//       });
//       const processCriticalHitSpy = jest.spyOn(
//         BattleActor.prototype as any,
//         "processCriticalHit"
//       );
//       const result = battleActor.attack(attacker, target, mockSkill);
//       console.debug("Messages:", result.messages);
//       console.debug(`Final damage: ${result.finalDamage}`);
//       console.debug(
//         `processCriticalHit return:`,
//         processCriticalHitSpy.mock.results[0]?.value
//       );
//       const expectedDamage = Math.max(1, (10 + 10) * 1.25 * (1 - 10 / 100)); // 22.5
//       expect(result.finalDamage).toBeCloseTo(expectedDamage);
//       expect(result.messages).toContain(
//         `⚡ CRÍTICO X 1.25! +1 energia e Sinergia aumentada`
//       );
//       expect(result.messages).toContain(
//         `💥 ${attacker.name} usou ${mockSkill.name} e causou ${Math.round(
//           expectedDamage
//         )} de dano em ${target.name}!`
//       );
//       expect(result.energy).toBe(1);
//       expect(target.stats.hp).toBeCloseTo(100 - expectedDamage);
//       expect(attacker.energyUniqueSkill).toBe(2);
//     });

//     test("should apply critical hit with multiplier 1.5", () => {
//       attacker = new Nexian({
//         ...defaultNexianProps,
//         stats: { ...mockStats, critical: 100 },
//       });
//       const randomValues = [0.8, 0.5, 0.5, 0.5]; // 0.8 for checkEvasion, 0.5 * 100 = 50 < 100 and 50 >= 45, < 65
//       let callCount = 0;
//       jest.spyOn(Math, "random").mockImplementation(() => {
//         const value = randomValues[callCount] || 0.5;
//         console.debug(
//           `Math.random call #${callCount + 1}, returning: ${value}`
//         );
//         callCount++;
//         return value;
//       });
//       const processCriticalHitSpy = jest.spyOn(
//         BattleActor.prototype as any,
//         "processCriticalHit"
//       );
//       const result = battleActor.attack(attacker, target, mockSkill);
//       console.debug("Messages:", result.messages);
//       console.debug(`Final damage: ${result.finalDamage}`);
//       console.debug(
//         `processCriticalHit return:`,
//         processCriticalHitSpy.mock.results[0]?.value
//       );
//       const expectedDamage = Math.max(1, (10 + 10) * 1.5 * (1 - 10 / 100)); // 27
//       expect(result.finalDamage).toBeCloseTo(expectedDamage);
//       expect(result.messages).toContain(
//         `⚡ CRÍTICO X 1.5! +1 energia e Sinergia aumentada`
//       );
//       expect(result.messages).toContain(
//         `💥 ${attacker.name} usou ${mockSkill.name} e causou ${Math.round(
//           expectedDamage
//         )} de dano em ${target.name}!`
//       );
//       expect(result.energy).toBe(1);
//       expect(target.stats.hp).toBeCloseTo(100 - expectedDamage);
//       expect(attacker.energyUniqueSkill).toBe(2);
//     });

//     test("should apply critical hit with multiplier 1.75", () => {
//       attacker = new Nexian({
//         ...defaultNexianProps,
//         stats: { ...mockStats, critical: 100 },
//       });
//       const randomValues = [0.8, 0.7, 0.5, 0.5]; // 0.8 for checkEvasion, 0.7 * 100 = 70 < 100 and 70 >= 65, < 85
//       let callCount = 0;
//       jest.spyOn(Math, "random").mockImplementation(() => {
//         const value = randomValues[callCount] || 0.5;
//         console.debug(
//           `Math.random call #${callCount + 1}, returning: ${value}`
//         );
//         callCount++;
//         return value;
//       });
//       const processCriticalHitSpy = jest.spyOn(
//         BattleActor.prototype as any,
//         "processCriticalHit"
//       );
//       const result = battleActor.attack(attacker, target, mockSkill);
//       console.debug("Messages:", result.messages);
//       console.debug(`Final damage: ${result.finalDamage}`);
//       console.debug(
//         `processCriticalHit return:`,
//         processCriticalHitSpy.mock.results[0]?.value
//       );
//       const expectedDamage = Math.max(1, (10 + 10) * 1.75 * (1 - 10 / 100)); // 31.5
//       expect(result.finalDamage).toBeCloseTo(expectedDamage);
//       expect(result.messages).toContain(
//         `⚡ CRÍTICO X 1.75! +1 energia e Sinergia aumentada`
//       );
//       expect(result.messages).toContain(
//         `💥 ${attacker.name} usou ${mockSkill.name} e causou ${Math.round(
//           expectedDamage
//         )} de dano em ${target.name}!`
//       );
//       expect(result.energy).toBe(2); // Critical + super damage (31.5 >= 30% of 100)
//       expect(target.stats.hp).toBeCloseTo(100 - expectedDamage);
//       expect(attacker.energyUniqueSkill).toBe(3); // 1 base + 1 critical + 1 super damage
//     });

//     test("should apply critical hit with multiplier 2.0", () => {
//       attacker = new Nexian({
//         ...defaultNexianProps,
//         stats: { ...mockStats, critical: 100 },
//       });
//       const randomValues = [0.8, 0.9, 0.5, 0.5]; // 0.8 for checkEvasion, 0.9 * 100 = 90 < 100 and 90 >= 85
//       let callCount = 0;
//       jest.spyOn(Math, "random").mockImplementation(() => {
//         const value = randomValues[callCount] || 0.5;
//         console.debug(
//           `Math.random call #${callCount + 1}, returning: ${value}`
//         );
//         callCount++;
//         return value;
//       });
//       const processCriticalHitSpy = jest.spyOn(
//         BattleActor.prototype as any,
//         "processCriticalHit"
//       );
//       const result = battleActor.attack(attacker, target, mockSkill);
//       console.debug("Messages:", result.messages);
//       console.debug(`Final damage: ${result.finalDamage}`);
//       console.debug(
//         `processCriticalHit return:`,
//         processCriticalHitSpy.mock.results[0]?.value
//       );
//       const expectedDamage = Math.max(1, (10 + 10) * 2.0 * (1 - 10 / 100)); // 36
//       expect(result.finalDamage).toBeCloseTo(expectedDamage);
//       expect(result.messages).toContain(
//         `⚡ CRÍTICO X 2! +1 energia e Sinergia aumentada`
//       );
//       expect(result.messages).toContain(
//         `💥 ${attacker.name} usou ${mockSkill.name} e causou ${Math.round(
//           expectedDamage
//         )} de dano em ${target.name}!`
//       );
//       expect(result.energy).toBe(2); // Critical + super damage (36 >= 30% of 100)
//       expect(target.stats.hp).toBeCloseTo(100 - expectedDamage);
//       expect(attacker.energyUniqueSkill).toBe(3); // 1 base + 1 critical + 1 super damage
//     });

//     test("should apply critical hit with forced multiplier 1.5", () => {
//       jest
//         .spyOn(BattleActor.prototype as any, "processCriticalHit")
//         .mockReturnValue({
//           multiplier: 1.5,
//           message: `⚡ CRÍTICO X 1.5! +1 energia e Sinergia aumentada`,
//         });
//       jest.spyOn(Math, "random").mockReturnValue(0.8);
//       const result = battleActor.attack(attacker, target, mockSkill);
//       console.debug("Messages:", result.messages);
//       console.debug(`Final damage: ${result.finalDamage}`);
//       const expectedDamage = Math.max(1, (10 + 10) * 1.5 * (1 - 10 / 100)); // 27
//       expect(result.finalDamage).toBeCloseTo(expectedDamage);
//       expect(result.messages).toContain(
//         `⚡ CRÍTICO X 1.5! +1 energia e Sinergia aumentada`
//       );
//       expect(result.messages).toContain(
//         `💥 ${attacker.name} usou ${mockSkill.name} e causou ${Math.round(
//           expectedDamage
//         )} de dano em ${target.name}!`
//       );
//       expect(result.energy).toBe(1);
//       expect(target.stats.hp).toBeCloseTo(100 - expectedDamage);
//       expect(attacker.energyUniqueSkill).toBe(2);
//     });
//   });

//   describe("Other Battle Tests", () => {
//     test("should fail attack if attacker is blinded", () => {
//       attacker.setEffects([
//         {
//           name: "blind",
//           statsChanges: [],
//           duration: 1,
//           chance: 100,
//           description: "",
//           remainingTurns: 1,
//           target: "self",
//         },
//       ]);
//       const result = battleActor.attack(attacker, target, mockSkill);
//       expect(result.finalDamage).toBe(0);
//       expect(result.messages).toContain(
//         `😵 ${attacker.name} errou o ataque porque está cego!`
//       );
//       expect(result.effectApplied).toBe(false);
//       expect(result.energy).toBe(0);
//       expect(target.stats.hp).toBe(100);
//     });

//     test("should fail attack if attacker is frozen", () => {
//       attacker.setEffects([
//         {
//           name: "freeze",
//           statsChanges: [],
//           duration: 1,
//           chance: 100,
//           description: "",
//           remainingTurns: 1,
//           target: "self",
//         },
//       ]);
//       const result = battleActor.attack(attacker, target, mockSkill);
//       expect(result.finalDamage).toBe(0);
//       expect(result.messages).toContain(
//         `❄️ ${attacker.name} não pode atacar pois está congelado!`
//       );
//       expect(result.effectApplied).toBe(false);
//       expect(result.energy).toBe(0);
//       expect(target.stats.hp).toBe(100);
//     });

//     test("should fail attack if attacker is paralyzed", () => {
//       attacker.setEffects([
//         {
//           name: "paralyze",
//           statsChanges: [],
//           duration: 1,
//           chance: 100,
//           description: "",
//           remainingTurns: 1,
//           target: "self",
//         },
//       ]);
//       const result = battleActor.attack(attacker, target, mockSkill);
//       expect(result.finalDamage).toBe(0);
//       expect(result.messages).toContain(
//         `⚡ ${attacker.name} não pode atacar pois está paralizado!`
//       );
//       expect(result.effectApplied).toBe(false);
//       expect(result.energy).toBe(0);
//       expect(target.stats.hp).toBe(100);
//     });

//     test("should fail attack if target evades", () => {
//       jest.spyOn(Math, "random").mockReturnValue(0);
//       target = new Nexian({
//         ...defaultNexianProps,
//         name: "Enemy",
//         stats: { ...mockStats, agility: 100, vel: 100 },
//       });
//       const result = battleActor.attack(attacker, target, mockSkill);
//       expect(result.finalDamage).toBe(0);
//       expect(result.messages).toContain(`💨 ${target.name} desviou do ataque!`);
//       expect(result.effectApplied).toBe(false);
//       expect(result.energy).toBe(0);
//       expect(target.stats.hp).toBe(100);
//     });

//     test("should fail attack if skill damage is zero", () => {
//       const zeroDamageSkill: Skill = { ...mockSkill, damage: 0 };
//       const result = battleActor.attack(attacker, target, zeroDamageSkill);
//       expect(result.finalDamage).toBe(0);
//       expect(result.messages).toContain("Dano da skill é 0!");
//       expect(result.effectApplied).toBe(false);
//       expect(result.energy).toBe(0);
//       expect(target.stats.hp).toBe(100);
//     });

//     test("should apply normal damage without critical", () => {
//       jest.spyOn(Math, "random").mockReturnValue(0.5);
//       const result = battleActor.attack(attacker, target, mockSkill);
//       const expectedDamage = Math.max(1, (10 + 10) * 1 * (1 - 10 / 100)); // 18
//       expect(result.finalDamage).toBeCloseTo(expectedDamage);
//       expect(result.messages).toContain(
//         `💥 ${attacker.name} usou ${mockSkill.name} e causou ${Math.round(
//           expectedDamage
//         )} de dano em ${target.name}!`
//       );
//       expect(result.effectApplied).toBe(true);
//       expect(result.energy).toBe(0);
//       expect(target.stats.hp).toBeCloseTo(100 - expectedDamage);
//       expect(attacker.energyUniqueSkill).toBe(1);
//     });

//     test("should apply super damage when damage is >= 30% of target hpMax", () => {
//       jest.spyOn(Math, "random").mockReturnValue(0.5);
//       attacker = new Nexian({
//         ...defaultNexianProps,
//         stats: { ...mockStats, atk: 50 },
//       });
//       const result = battleActor.attack(attacker, target, mockSkill);
//       const expectedDamage = Math.max(1, (50 + 10) * 1 * (1 - 10 / 100)); // 54
//       expect(result.finalDamage).toBeCloseTo(expectedDamage);
//       expect(result.messages).toContain(
//         "🗡️🗡️ Dano pesado! Sinergia aumentada +1"
//       );
//       expect(result.energy).toBe(1);
//       expect(target.stats.hp).toBeCloseTo(100 - expectedDamage);
//       expect(attacker.energyUniqueSkill).toBe(2);
//     });

//     test("should apply skill effect to self", () => {
//       const selfSkill: Skill = {
//         ...mockSkill,
//         effect: { ...mockSkill.effect, target: "self" },
//       };
//       jest.spyOn(Math, "random").mockReturnValue(0.5);
//       const result = battleActor.attack(attacker, target, selfSkill);
//       const expectedDamage = Math.max(1, (10 + 10) * 1 * (1 - 10 / 100)); // 18
//       expect(result.effectApplied).toBe(true);
//       expect(result.messages).toContain(
//         `💫 Efeito ${selfSkill.effect.name} aplicado em ${attacker.name}`
//       );
//       expect(attacker.activeEffects).toHaveLength(1);
//       expect(attacker.activeEffects[0].name).toBe("Damage");
//       expect(target.stats.hp).toBeCloseTo(100 - expectedDamage);
//     });

//     test("should apply skill effect to enemy", () => {
//       jest.spyOn(Math, "random").mockReturnValue(0.5);
//       const result = battleActor.attack(attacker, target, mockSkill);
//       const expectedDamage = Math.max(1, (10 + 10) * 1 * (1 - 10 / 100)); // 18
//       expect(result.effectApplied).toBe(true);
//       expect(result.messages).toContain(
//         `💫 Efeito ${mockSkill.effect.name} aplicado em ${target.name}`
//       );
//       expect(target.activeEffects).toHaveLength(1);
//       expect(target.activeEffects[0].name).toBe("Damage");
//       expect(target.stats.hp).toBeCloseTo(100 - expectedDamage);
//     });
//   });

//   afterEach(() => {
//     jest.spyOn(Math, "random").mockRestore();
//     jest
//       .spyOn(BattleActor.prototype as any, "processCriticalHit")
//       .mockRestore();
//   });
// });
