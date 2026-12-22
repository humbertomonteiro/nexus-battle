// import { EffectManager } from "../services/EffectManager";
// import { Nexian } from "../entities/Nexian";
// import { BattleActor } from "../services/BattleActor";
// import type { PassiveManager } from "../services/PassiveManager";
// import type { ActiveEffect, Effect } from "../types/EffectTypes";
// import type {
//   NexianProps,
//   Skill,
//   EvolutionRequirement,
// } from "../types/NexianTypes";
// import type { Stats, PassiveResult } from "../types/Types";

// // Mock de estatísticas padrão
// const mockStats: Stats = {
//   hp: 100,
//   hpMax: 100,
//   atk: 10,
//   def: 10,
//   vel: 10,
//   agility: 10,
//   critical: 10,
//   resistanceElemental: 0,
// };

// // Mock de habilidade padrão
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

// // Mock dos requisitos de evolução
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
//     level: 20,
//     drop: "Orbe",
//     newStats: { ...mockStats, hpMax: 200 },
//     synergy: 70,
//   },
//   {
//     stage: 4,
//     level: 30,
//     drop: "Essência",
//     newStats: { ...mockStats, hpMax: 250 },
//     synergy: 95,
//   },
// ];

// // Propriedades padrão do Nexian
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

// // Mock do PassiveManager
// const mockPassiveManager: Partial<PassiveManager> = {
//   applyRacePassive: jest.fn(
//     (
//       trigger: "turnStart" | "onHit" | "onReceiveDamage",
//       nexian: Nexian,
//       target?: Nexian,
//       finalDamage?: number,
//       messages: string[] = []
//     ): PassiveResult => {
//       if (nexian.race === "fairy" && trigger === "onReceiveDamage") {
//         const roll = Math.random() * 100;
//         if (roll < 15) {
//           effectManager.applyEffect(
//             {
//               name: "Ilusões Mágicas",
//               statsChanges: [],
//               duration: 1,
//               chance: 100,
//               description: "Chance de escapar de ataques",
//               target: "self", // Corrigido para "self"
//             },
//             nexian,
//             messages
//           );
//           return {
//             message: `[Passiva Raça fairy]: 🧚 ${nexian.name} ativou Ilusões Mágicas!`,
//             effectApplied: true,
//           };
//         }
//         return {
//           message: `[Passiva Raça fairy]: Falha ao ativar Ilusões Mágicas em ${nexian.name}`,
//           effectApplied: false,
//         };
//       } else if (
//         nexian.race === "beast" &&
//         trigger === "onHit" &&
//         target &&
//         finalDamage !== undefined
//       ) {
//         const roll = Math.random() * 100;
//         if (roll < 25) {
//           const secondDamage = finalDamage * 0.3;
//           target.stats.hp = Math.max(0, target.stats.hp - secondDamage);
//           effectManager.applyEffect(
//             {
//               name: "Fúria Selvagem",
//               statsChanges: [],
//               duration: 1,
//               chance: 100,
//               description: "Chance de atacar novamente com 30% do dano",
//               target: "self",
//             },
//             target,
//             messages
//           );
//           return {
//             message: `[Passiva Raça beast]: 🐾 ${
//               nexian.name
//             } atacou novamente com Fúria Selvagem, causando ${secondDamage.toFixed(
//               2
//             )} de dano!`,
//             effectApplied: true,
//           };
//         }
//       } else if (
//         nexian.race === "meca" &&
//         trigger === "onReceiveDamage" &&
//         finalDamage !== undefined
//       ) {
//         const roll = Math.random() * 100;
//         if (roll < 30) {
//           effectManager.applyEffect(
//             {
//               name: "Escudo Mecânico",
//               statsChanges: [],
//               duration: 2,
//               chance: 100,
//               description: "Gera um escudo que absorve 50% do dano",
//               target: "self",
//             },
//             nexian,
//             messages
//           );
//           return {
//             message: `[Passiva Raça meca]: 🤖 ${nexian.name} gerou um Escudo Mecânico que absorve 50% do dano por 2 turnos!`,
//             effectApplied: true,
//           };
//         }
//       } else if (nexian.race === "insectoid" && trigger === "onHit" && target) {
//         const roll = Math.random() * 100;
//         if (roll < 25) {
//           effectManager.applyEffect(
//             {
//               name: "Veneno Insetoide",
//               statsChanges: [{ stat: "hp", value: -8, type: "percentage" }],
//               duration: 2,
//               chance: 100,
//               description: "Envenena o inimigo por 2 turnos",
//               target: "enemy",
//             },
//             target,
//             messages
//           );
//           return {
//             message: `[Passiva Raça insectoid]: 🦟 ${target.name} foi envenenado por 2 turnos!`,
//             effectApplied: true,
//           };
//         }
//       } else if (
//         nexian.race === "demon" &&
//         trigger === "onReceiveDamage" &&
//         target &&
//         finalDamage !== undefined
//       ) {
//         const roll = Math.random() * 100;
//         if (roll < 25) {
//           const reflectedDamage = finalDamage * 0.5;
//           target.stats.hp = Math.max(0, target.stats.hp - reflectedDamage);
//           effectManager.applyEffect(
//             {
//               name: "Portal Demoníaco",
//               statsChanges: [],
//               duration: 1,
//               chance: 100,
//               description: "Devolve metade do dano recebido",
//               target: "self",
//             },
//             nexian,
//             messages
//           );
//           return {
//             message: `[Passiva Raça demon]: 😈 ${
//               nexian.name
//             } devolveu ${reflectedDamage.toFixed(
//               2
//             )} de dano com Portal Demoníaco!`,
//             effectApplied: true,
//           };
//         }
//       } else if (nexian.race === "elemental" && trigger === "turnStart") {
//         const roll = Math.random() * 100;
//         if (
//           roll < 20 &&
//           nexian.activeEffects.some((effect) =>
//             effect.statsChanges.some((change) => change.value < 0)
//           )
//         ) {
//           effectManager.removeNegativeEffects(nexian, messages);
//           return {
//             message: `[Passiva Raça elemental]: 🌐 ${nexian.name} resistiu a os efeitos negativos!`,
//             effectApplied: true,
//           };
//         }
//       } else if (nexian.race === "mythical" && trigger === "turnStart") {
//         if (
//           nexian.stats.hp > nexian.stats.hpMax * 0.3 &&
//           !nexian.activeEffects.some((effect) => effect.name === "Aura Mítica")
//         ) {
//           effectManager.applyEffect(
//             {
//               name: "Aura Mítica",
//               statsChanges: [
//                 { stat: "critical", value: 10, type: "percentage" },
//                 { stat: "agility", value: 10, type: "percentage" },
//                 { stat: "atk", value: 10, type: "percentage" },
//                 { stat: "def", value: 10, type: "percentage" },
//                 { stat: "vel", value: 10, type: "percentage" },
//                 { stat: "resistanceElemental", value: 10, type: "percentage" },
//               ],
//               duration: "all",
//               chance: 100,
//               description: "Aumenta todos os stats em 10% até HP ≤ 30%",
//               target: "self",
//             },
//             nexian,
//             messages
//           );
//           return {
//             message: `[Passiva Raça mythical]: 🦄 ${nexian.name} ativou Aura Mítica! todos os stats +10%.`,
//             effectApplied: true,
//           };
//         }
//       } else if (
//         nexian.race === "dragon" &&
//         trigger === "turnStart" &&
//         nexian.stats.hp < nexian.stats.hpMax * 0.3
//       ) {
//         effectManager.applyEffect(
//           {
//             name: "Fúria Dracônica",
//             statsChanges: [
//               { stat: "atk", value: 15, type: "percentage" },
//               { stat: "critical", value: 10, type: "percentage" },
//             ],
//             duration: "all",
//             chance: 100,
//             description: "Aumenta ATK em 15% e CRÍTICO em 10% quando HP < 30%",
//             target: "self",
//           },
//           nexian,
//           messages
//         );
//         return {
//           message: `[Passiva Raça dragon]: 🐉 ${nexian.name} ativou Fúria Dracônica! ATK +15% e CRÍTICO +10%.`,
//           effectApplied: true,
//         };
//       }
//       return { message: "", effectApplied: false };
//     }
//   ),
//   applyElementPassive: jest.fn(
//     (
//       trigger: "onSkill" | "onHit",
//       nexian: Nexian,
//       skill: Skill,
//       target?: Nexian,
//       messages: string[] = []
//     ): PassiveResult => {
//       if (skill.element === "water" && trigger === "onHit") {
//         const roll = Math.random() * 100;
//         if (roll < 30) {
//           const heal = nexian.stats.hpMax * 0.05;
//           nexian.stats.hp = Math.min(
//             nexian.stats.hpMax,
//             nexian.stats.hp + heal
//           );
//           return {
//             message: `[Passiva elemento Água]: 💧 ${
//               nexian.name
//             } se curou ${heal.toFixed(2)} de HP (Fonte da Vida).`,
//             effectApplied: true,
//           };
//         }
//       } else if (
//         skill.element === "earth" &&
//         trigger === "onHit" &&
//         nexian.stats.hp <= nexian.stats.hpMax * 0.3
//       ) {
//         const roll = Math.random() * 100;
//         if (
//           roll < 20 &&
//           !nexian.activeEffects.some((e) => e.name === "Carapaça Rochosa")
//         ) {
//           effectManager.applyEffect(
//             {
//               name: "Carapaça Rochosa",
//               statsChanges: [
//                 { stat: "def", value: 20, type: "percentage" },
//                 { stat: "vel", value: -5, type: "percentage" },
//               ],
//               duration: 4,
//               chance: 100,
//               description:
//                 "20% de chance de aumenta DEF 20% e reduz VEL em 5% por 4 turnos",
//               target: "self",
//             },
//             nexian,
//             messages
//           );
//           return {
//             message: `[Passiva elemento Terra]: 🪨 ${nexian.name} ativou Carapaça Rochosa! DEF +20%, VEL -5%.`,
//             effectApplied: true,
//           };
//         }
//       } else if (skill.element === "air" && trigger === "onHit") {
//         const roll = Math.random() * 100;
//         if (roll < 25) {
//           effectManager.applyEffect(
//             {
//               name: "Vento Veloz",
//               statsChanges: [
//                 { stat: "vel", value: 10, type: "percentage" },
//                 { stat: "agility", value: 10, type: "percentage" },
//               ],
//               duration: 3,
//               chance: 100,
//               description:
//                 "Chance de 25% de aumenta VEL e AGILITY em 10% por 3 turnos",
//               target: "self",
//             },
//             nexian,
//             messages
//           );
//           return {
//             message: `[Passiva elemento Vento]: 🌬️ ${nexian.name} ativou Vento Veloz! VEL e AGILITY +10% por 3 turnos.`,
//             effectApplied: true,
//           };
//         }
//       } else if (skill.element === "ice" && trigger === "onHit" && target) {
//         const roll = Math.random() * 100;
//         if (roll < 15) {
//           effectManager.applyEffect(
//             {
//               name: "freeze",
//               statsChanges: [],
//               duration: 1,
//               chance: 100,
//               description:
//                 "Chance de congelar inimigo por 1 turno ao usar habilidade de gelo",
//               target: "enemy",
//             },
//             target,
//             messages
//           );
//           return {
//             message: `[Passiva elemento Gelo]: ❄️ ${target.name} foi congelado por 1 turno!`,
//             effectApplied: true,
//           };
//         }
//       } else if (
//         skill.element === "electric" &&
//         trigger === "onHit" &&
//         target
//       ) {
//         const roll = Math.random() * 100;
//         if (roll < 15) {
//           effectManager.applyEffect(
//             {
//               name: "paralyze",
//               statsChanges: [],
//               duration: 1,
//               chance: 100,
//               description:
//                 "Chance de eletrocutar inimigo por 1 turno ao usar habilidade de raio",
//               target: "enemy",
//             },
//             target,
//             messages
//           );
//           return {
//             message: `[Passiva elemento Elétrico]: ⚡ ${target.name} foi eletrocutado por 1 turno!`,
//             effectApplied: true,
//           };
//         }
//       } else if (skill.element === "metal" && trigger === "onHit" && target) {
//         const roll = Math.random() * 100;
//         if (roll < 20) {
//           effectManager.applyEffect(
//             {
//               name: "Enferrujar",
//               statsChanges: [
//                 { stat: "vel", value: -10, type: "percentage" },
//                 { stat: "agility", value: -15, type: "percentage" },
//               ],
//               duration: 3,
//               chance: 100,
//               description:
//                 "Chance de 20% de reduzir do inimigo VEL em 10% e AGILITY em 15%",
//               target: "enemy",
//             },
//             target,
//             messages
//           );
//           return {
//             message: `[Passiva elemento Metal]: 🛠️ ${target.name} teve VEL e AGILITY reduzidos por 3 turnos!`,
//             effectApplied: true,
//           };
//         }
//       } else if (skill.element === "light" && trigger === "onHit" && target) {
//         const roll = Math.random() * 100;
//         if (roll < 50) {
//           effectManager.applyEffect(
//             {
//               name: "blind",
//               statsChanges: [],
//               duration: 1,
//               chance: 100,
//               description: "50% de chance de cegar o inimigo",
//               target: "enemy",
//             },
//             target,
//             messages
//           );
//           return {
//             message: `[Passiva elemento Luz]: 💡 ${target.name} foi cegado por 1 turno!`,
//             effectApplied: true,
//           };
//         }
//       } else if (skill.element === "shadow" && trigger === "onHit" && target) {
//         const roll = Math.random() * 100;
//         if (roll < 40) {
//           const heal = target.stats.hpMax * 0.05;
//           target.stats.hp = Math.max(0, target.stats.hp - heal);
//           nexian.stats.hp = Math.min(
//             nexian.stats.hpMax,
//             nexian.stats.hp + heal
//           );
//           return {
//             message: `[Passiva elemento Trevas]: 🖤 ${
//               nexian.name
//             } absorveu ${heal.toFixed(2)} de HP (Sugar Vida).`,
//             effectApplied: true,
//           };
//         }
//       } else if (skill.element === "forest" && trigger === "onHit") {
//         const roll = Math.random() * 100;
//         if (roll < 30) {
//           const heal = nexian.stats.hpMax * 0.05;
//           nexian.stats.hp = Math.min(
//             nexian.stats.hpMax,
//             nexian.stats.hp + heal
//           );
//           return {
//             message: `[Passiva elemento Floresta]: 🌿 ${
//               nexian.name
//             } se curou ${heal.toFixed(2)} de HP (Natureza Curativa).`,
//             effectApplied: true,
//           };
//         }
//       } else if (skill.element === "fire" && trigger === "onHit" && target) {
//         const roll = Math.random() * 100;
//         if (roll < 20) {
//           effectManager.applyEffect(
//             {
//               name: "Queimadura",
//               statsChanges: [{ stat: "hp", value: -6, type: "percentage" }],
//               duration: 3,
//               chance: 100,
//               description: "20% de chance de aplicar queimar por 3 turnos",
//               target: "enemy",
//             },
//             target,
//             messages
//           );
//           return {
//             message: `[Passiva elemento Fogo]: 🔥 Queimadura aplicada!`,
//             effectApplied: true,
//           };
//         }
//       }
//       return { message: "", effectApplied: false };
//     }
//   ),
// };

// let effectManager: EffectManager;
// let battleActor: BattleActor;

// describe("EffectManager", () => {
//   let nexian: Nexian;
//   let enemy: Nexian;

//   beforeEach(() => {
//     effectManager = new EffectManager();
//     battleActor = new BattleActor(
//       effectManager,
//       mockPassiveManager as PassiveManager
//     );
//     nexian = new Nexian({ ...defaultNexianProps });
//     enemy = new Nexian({
//       ...defaultNexianProps,
//       name: "Sylphira",
//       race: "fairy",
//     });
//     // Mock para evitar evasão natural no BattleActor
//     jest.spyOn(battleActor as any, "checkEvasion").mockReturnValue(false);
//     jest.spyOn(console, "log").mockImplementation(() => {});
//   });

//   afterEach(() => {
//     jest.clearAllMocks();
//     jest.restoreAllMocks();
//   });

//   // Teste 1: Processamento de mudanças de HP (cura)
//   test("should process HP changes (Regen) in processActiveEffects", () => {
//     const effect: Effect = {
//       name: "Regen",
//       target: "self",
//       statsChanges: [
//         { stat: "hp", value: 8, type: "percentage" },
//         { stat: "hp", value: 5, type: "fixed" },
//       ],
//       duration: 3,
//       chance: 100,
//       description: "Cura 8% HP + 5 fixo por turno",
//     };

//     const messages: string[] = [];
//     effectManager.applyEffect(effect, nexian, messages);
//     expect(nexian.stats.hp).toBeCloseTo(100); // 100 + 13 = 113, limitado a 100
//     expect(messages).toContain("🌿 Regen curou 13.00 de HP em Draco!");

//     messages.length = 0;
//     nexian.stats.hp = 80; // Simula dano
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.stats.hp).toBeCloseTo(93); // 80 + 13
//     expect(messages).toContain("🌿 Regen curou 13.00 de HP em Draco!");
//     expect(nexian.activeEffects[0].remainingTurns).toBe(2);

//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.stats.hp).toBeCloseTo(100); // 93 + 13 = 106, limitado a 100
//     expect(messages).toContain("🌿 Regen curou 13.00 de HP em Draco!");
//     expect(nexian.activeEffects[0].remainingTurns).toBe(1);

//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects).toEqual([]);
//     expect(messages).toContain("⏳ O efeito Regen em Draco acabou!");
//   });

//   // Teste 2: Processamento de dano em HP (Poison)
//   test("should process HP damage (Poison) in processActiveEffects", () => {
//     const effect: Effect = {
//       name: "Poison",
//       target: "self",
//       statsChanges: [
//         { stat: "hp", value: -10, type: "percentage" },
//         { stat: "hp", value: -5, type: "fixed" },
//       ],
//       duration: 3,
//       chance: 100,
//       description: "Causa 10% HP + 5 fixo de dano por turno",
//     };

//     const messages: string[] = [];
//     effectManager.applyEffect(effect, nexian, messages);
//     expect(nexian.stats.hp).toBeCloseTo(85); // 100 - (10% + 5) = 85
//     expect(messages).toContain("🔥 Poison causou 15.00 de dano em Draco!");

//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.stats.hp).toBeCloseTo(70); // 85 - 15
//     expect(messages).toContain("🔥 Poison causou 15.00 de dano em Draco!");
//     expect(nexian.activeEffects[0].remainingTurns).toBe(2);

//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.stats.hp).toBeCloseTo(55); // 70 - 15
//     expect(messages).toContain("🔥 Poison causou 15.00 de dano em Draco!");
//     expect(nexian.activeEffects[0].remainingTurns).toBe(1);

//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects).toEqual([]);
//     expect(messages).toContain("⏳ O efeito Poison em Draco acabou!");
//   });

//   // Teste 3: Aplicação e remoção de efeito de ataque
//   test("should apply and remove effect impacting atk with getEffectiveStat", () => {
//     const effect: Effect = {
//       name: "Attack Boost",
//       target: "self",
//       statsChanges: [
//         { stat: "atk", value: 20, type: "percentage" },
//         { stat: "atk", value: 5, type: "fixed" },
//       ],
//       duration: 2,
//       chance: 100,
//       description: "Aumenta atk em 20% + 5 fixo por 2 turnos",
//     };

//     const messages: string[] = [];
//     expect(nexian.getEffectiveStat("atk")).toBe(10); // Base atk = 10

//     effectManager.applyEffect(effect, nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(1);
//     expect(nexian.getEffectiveStat("atk")).toBeCloseTo(17); // 10 * 1.2 + 5 = 17
//     expect(messages).toContain("💫 Efeito Attack Boost aplicado em Draco");

//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects[0].remainingTurns).toBe(1);
//     expect(nexian.getEffectiveStat("atk")).toBeCloseTo(17); // Efeito ainda ativo

//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects).toEqual([]);
//     expect(nexian.getEffectiveStat("atk")).toBe(10); // Volta ao valor base
//     expect(messages).toContain("⏳ O efeito Attack Boost em Draco acabou!");
//   });

//   // Teste 4: Não aplicar efeitos com target "enemy" em getEffectiveStat
//   test("should not apply enemy-targeted effect in getEffectiveStat", () => {
//     const effect: Effect = {
//       name: "Enemy Debuff",
//       target: "enemy",
//       statsChanges: [{ stat: "atk", value: -20, type: "percentage" }],
//       duration: 2,
//       chance: 100,
//       description: "Reduz atk do inimigo em 20% por 2 turnos",
//     };

//     const messages: string[] = [];
//     expect(nexian.getEffectiveStat("atk")).toBe(10); // Base atk = 10

//     effectManager.applyEffect(effect, nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(1);
//     expect(nexian.getEffectiveStat("atk")).toBe(10); // Não afetado, pois target é "enemy"
//     expect(messages).toContain("💫 Efeito Enemy Debuff aplicado em Draco");

//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects[0].remainingTurns).toBe(1);
//     expect(nexian.getEffectiveStat("atk")).toBe(10); // Ainda não afetado

//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects).toEqual([]);
//     expect(nexian.getEffectiveStat("atk")).toBe(10); // Permanece no valor base
//     expect(messages).toContain("⏳ O efeito Enemy Debuff em Draco acabou!");
//   });

//   // Teste 5: Ilusões Mágicas (Correção do erro)
//   test("should block damage with Ilusões Mágicas during its duration", () => {
//     const effect: Effect = {
//       name: "Ilusões Mágicas",
//       statsChanges: [],
//       duration: 1,
//       chance: 100,
//       description: "Chance de escapar de ataques",
//       target: "self",
//     };

//     const messages: string[] = [];
//     effectManager.applyEffect(effect, enemy, messages);
//     expect(enemy.activeEffects).toHaveLength(1);
//     expect(enemy.activeEffects[0].name).toBe("Ilusões Mágicas");
//     expect(enemy.activeEffects[0].remainingTurns).toBe(1);
//     expect(messages).toContain(
//       "💫 Efeito Ilusões Mágicas aplicado em Sylphira"
//     );

//     const result = battleActor.attack(nexian, enemy, {
//       ...mockSkill,
//       element: "fire",
//     });
//     expect(result.finalDamage).toBe(0);
//     expect(result.messages).toContain(
//       "🧚 Sylphira desviou do ataque com Ilusões Mágicas!"
//     );

//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.activeEffects).toHaveLength(0);
//     expect(messages).toContain(
//       "⏳ O efeito Ilusões Mágicas em Sylphira acabou!"
//     );

//     messages.length = 0;
//     const resultAfter = battleActor.attack(nexian, enemy, {
//       ...mockSkill,
//       element: "fire",
//     });
//     expect(resultAfter.finalDamage).toBeGreaterThan(0);
//     expect(resultAfter.messages).not.toContain(
//       "🧚 Sylphira desviou do ataque com Ilusões Mágicas!"
//     );
//   });

//   // Teste 6: Não persistir Ilusões Mágicas após expiração
//   test("should not persist Ilusões Mágicas after expiration without reapplication", () => {
//     const messages: string[] = [];
//     const effect: Effect = {
//       name: "Ilusões Mágicas",
//       statsChanges: [],
//       duration: 1,
//       chance: 100,
//       description: "Chance de escapar de ataques",
//       target: "self",
//     };

//     effectManager.applyEffect(effect, enemy, messages);
//     expect(enemy.activeEffects).toHaveLength(1);

//     let result = battleActor.attack(nexian, enemy, {
//       ...mockSkill,
//       element: "fire",
//     });
//     expect(result.finalDamage).toBe(0);
//     expect(result.messages).toContain(
//       "🧚 Sylphira desviou do ataque com Ilusões Mágicas!"
//     );

//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.activeEffects).toHaveLength(0);
//     expect(messages).toContain(
//       "⏳ O efeito Ilusões Mágicas em Sylphira acabou!"
//     );

//     messages.length = 0;
//     result = battleActor.attack(nexian, enemy, {
//       ...mockSkill,
//       element: "fire",
//     });
//     expect(result.finalDamage).toBeGreaterThan(0);
//     expect(result.messages).not.toContain(
//       "🧚 Sylphira desviou do ataque com Ilusões Mágicas!"
//     );
//   });

//   // Teste 7: Veneno Insetoide (Correção do erro)
//   test("should apply Veneno Insetoide with 25% chance onHit and last 2 turns", () => {
//     const messages: string[] = [];
//     const insectoidNexian = new Nexian({
//       ...defaultNexianProps,
//       name: "Insectoid",
//       race: "insectoid",
//     });
//     jest.spyOn(Math, "random").mockReturnValue(0.2); // 20% < 25%

//     const result = mockPassiveManager.applyRacePassive!(
//       "onHit",
//       insectoidNexian,
//       enemy,
//       undefined,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "🦟 Sylphira foi envenenado por 2 turnos!"
//     );
//     expect(enemy.activeEffects).toHaveLength(1);
//     expect(enemy.activeEffects[0].name).toBe("Veneno Insetoide");
//     expect(enemy.activeEffects[0].remainingTurns).toBe(2);
//     expect(messages).toContain(
//       "💫 Efeito Veneno Insetoide aplicado em Sylphira"
//     );

//     // Turno 1: Aplica dano imediatamente
//     expect(enemy.stats.hp).toBeCloseTo(92); // 100 - 8% = 92

//     // Turno 2
//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.stats.hp).toBeCloseTo(84.64); // 92 - 8% de 92 = 84.64
//     expect(messages).toContain(
//       "🔥 Veneno Insetoide causou 7.36 de dano em Sylphira!"
//     );
//     expect(enemy.activeEffects[0].remainingTurns).toBe(1);

//     // Turno 3: Efeito expira
//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.activeEffects).toHaveLength(0);
//     expect(messages).toContain(
//       "⏳ O efeito Veneno Insetoide em Sylphira acabou!"
//     );
//     expect(enemy.stats.hp).toBeCloseTo(84.64); // Sem mais dano

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   // Teste 8: Fúria Dracônica (Correção do erro)
//   test("should apply Fúria Dracônica when HP < 30% and last until HP >= 30%", () => {
//     const messages: string[] = [];
//     const dragonNexian = new Nexian({
//       ...defaultNexianProps,
//       name: "Dragon",
//       race: "dragon",
//     });
//     dragonNexian.stats.hp = 20; // < 30% of 100

//     const result = mockPassiveManager.applyRacePassive!(
//       "turnStart",
//       dragonNexian,
//       undefined,
//       undefined,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "🐉 Dragon ativou Fúria Dracônica! ATK +15% e CRÍTICO +10%."
//     );
//     expect(dragonNexian.activeEffects).toHaveLength(1);
//     expect(dragonNexian.activeEffects[0].name).toBe("Fúria Dracônica");
//     expect(dragonNexian.getEffectiveStat("atk")).toBeCloseTo(11.5); // 10 * 1.15
//     expect(dragonNexian.getEffectiveStat("critical")).toBeCloseTo(11); // 10 * 1.10
//     expect(messages).toContain("💫 Efeito Fúria Dracônica aplicado em Dragon");

//     // Simular HP >= 30%
//     dragonNexian.stats.hp = 31;
//     messages.length = 0;
//     effectManager.processActiveEffects(dragonNexian, messages);
//     expect(dragonNexian.activeEffects).toHaveLength(0);
//     expect(messages).toContain("⏳ O efeito Fúria Dracônica em Dragon acabou!");
//     expect(dragonNexian.getEffectiveStat("atk")).toBe(10);
//   });

//   // Teste 9: Enferrujar (Correção do erro)
//   test("should apply Enferrujar with 20% chance onHit and last 3 turns", () => {
//     const messages: string[] = [];
//     jest.spyOn(Math, "random").mockReturnValue(0.1); // 10% < 20%

//     const result = mockPassiveManager.applyElementPassive!(
//       "onHit",
//       nexian,
//       { ...mockSkill, element: "metal" },
//       enemy,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "🛠️ Sylphira teve VEL e AGILITY reduzidos por 3 turnos!"
//     );
//     expect(enemy.activeEffects).toHaveLength(1);
//     expect(enemy.activeEffects[0].name).toBe("Enferrujar");
//     expect(enemy.activeEffects[0].remainingTurns).toBe(3);
//     expect(enemy.getEffectiveStat("vel")).toBeCloseTo(9); // 10 * 0.9
//     expect(enemy.getEffectiveStat("agility")).toBeCloseTo(8.5); // 10 * 0.85
//     expect(messages).toContain("💫 Efeito Enferrujar aplicado em Sylphira");

//     // Turno 1
//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.activeEffects[0].remainingTurns).toBe(2);
//     expect(enemy.getEffectiveStat("vel")).toBeCloseTo(9);

//     // Turno 2
//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.activeEffects[0].remainingTurns).toBe(1);
//     expect(enemy.getEffectiveStat("vel")).toBeCloseTo(9);

//     // Turno 3: Efeito expira
//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.activeEffects).toHaveLength(0);
//     expect(messages).toContain("⏳ O efeito Enferrujar em Sylphira acabou!");
//     expect(enemy.getEffectiveStat("vel")).toBe(10);

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   // Teste 10: Queimadura (Correção do erro)
//   test("should apply Queimadura with 20% chance onHit and last 3 turns", () => {
//     const messages: string[] = [];
//     jest.spyOn(Math, "random").mockReturnValue(0.1); // 10% < 20%

//     const result = mockPassiveManager.applyElementPassive!(
//       "onHit",
//       nexian,
//       { ...mockSkill, element: "fire" },
//       enemy,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain("🔥 Queimadura aplicada!");
//     expect(enemy.activeEffects).toHaveLength(1);
//     expect(enemy.activeEffects[0].name).toBe("Queimadura");
//     expect(enemy.activeEffects[0].remainingTurns).toBe(3);
//     expect(messages).toContain("💫 Efeito Queimadura aplicado em Sylphira");

//     // Turno 1: Aplica dano imediatamente
//     expect(enemy.stats.hp).toBeCloseTo(94); // 100 - 6% = 94

//     // Turno 2
//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.stats.hp).toBeCloseTo(88.36); // 94 - 6% de 94
//     expect(messages).toContain(
//       "🔥 Queimadura causou 5.64 de dano em Sylphira!"
//     );
//     expect(enemy.activeEffects[0].remainingTurns).toBe(2);

//     // Turno 3
//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.stats.hp).toBeCloseTo(83.06); // 88.36 - 6% de 88.36
//     expect(messages).toContain(
//       "🔥 Queimadura causou 5.30 de dano em Sylphira!"
//     );
//     expect(enemy.activeEffects[0].remainingTurns).toBe(1);

//     // Turno 4: Efeito expira
//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.activeEffects).toHaveLength(0);
//     expect(messages).toContain("⏳ O efeito Queimadura em Sylphira acabou!");
//     expect(enemy.stats.hp).toBeCloseTo(83.06); // Sem mais dano

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   // Teste 11: Duração de todos os efeitos (teste genérico)
//   test.each([
//     { name: "Ilusões Mágicas", duration: 1 },
//     { name: "Escudo Mecânico", duration: 2 },
//     { name: "Veneno Insetoide", duration: 2 },
//     { name: "Enferrujar", duration: 3 },
//     { name: "Queimadura", duration: 3 },
//     { name: "Vento Veloz", duration: 3 },
//     { name: "Carapaça Rochosa", duration: 4 },
//     { name: "freeze", duration: 1 },
//     { name: "paralyze", duration: 1 },
//     { name: "blind", duration: 1 },
//   ])("should last exactly $duration turns for $name", ({ name, duration }) => {
//     const messages: string[] = [];
//     const effect: Effect = {
//       name,
//       statsChanges: [],
//       duration,
//       chance: 100,
//       description: `${name} effect`,
//       target: "self",
//     };

//     effectManager.applyEffect(effect, nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(1);
//     expect(nexian.activeEffects[0].name).toBe(name);
//     expect(nexian.activeEffects[0].remainingTurns).toBe(duration);

//     for (let i = 1; i <= duration + 1; i++) {
//       messages.length = 0;
//       effectManager.processActiveEffects(nexian, messages);
//       const expectedRemaining = duration - i;

//       if (expectedRemaining >= 0) {
//         expect(nexian.activeEffects).toHaveLength(1);
//         expect(nexian.activeEffects[0].remainingTurns).toBe(expectedRemaining);
//       } else {
//         expect(nexian.activeEffects).toHaveLength(0);
//         expect(messages).toContain(`⏳ O efeito ${name} em Draco acabou!`);
//       }
//     }
//   });

//   // Teste 12: Aura Mítica com duração "all"
//   test("should maintain Aura Mítica until HP <= 30%", () => {
//     const messages: string[] = [];
//     const mythicalNexian = new Nexian({
//       ...defaultNexianProps,
//       name: "Mythical",
//       race: "mythical",
//     });
//     mythicalNexian.stats.hp = 50; // > 30%

//     const result = mockPassiveManager.applyRacePassive!(
//       "turnStart",
//       mythicalNexian,
//       undefined,
//       undefined,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(mythicalNexian.activeEffects[0].name).toBe("Aura Mítica");
//     expect(mythicalNexian.getEffectiveStat("atk")).toBeCloseTo(11); // 10 * 1.1

//     // Processar turnos sem mudança de HP
//     for (let i = 0; i < 3; i++) {
//       messages.length = 0;
//       effectManager.processActiveEffects(mythicalNexian, messages);
//       expect(mythicalNexian.activeEffects).toHaveLength(1);
//       expect(mythicalNexian.activeEffects[0].name).toBe("Aura Mítica");
//     }

//     // Reduzir HP para <= 30%
//     mythicalNexian.stats.hp = 30;
//     messages.length = 0;
//     effectManager.processActiveEffects(mythicalNexian, messages);
//     expect(mythicalNexian.activeEffects).toHaveLength(0);
//     expect(messages).toContain("⏳ O efeito Aura Mítica em Mythical acabou!");
//     expect(mythicalNexian.getEffectiveStat("atk")).toBe(10);
//   });

//   // Teste 13: Múltiplos efeitos simultâneos
//   test("should handle multiple simultaneous effects correctly", () => {
//     const messages: string[] = [];
//     const effect1: Effect = {
//       name: "Attack Boost",
//       statsChanges: [{ stat: "atk", value: 20, type: "percentage" }],
//       duration: 2,
//       chance: 100,
//       description: "Aumenta atk em 20%",
//       target: "self",
//     };
//     const effect2: Effect = {
//       name: "Poison",
//       statsChanges: [{ stat: "hp", value: -10, type: "percentage" }],
//       duration: 3,
//       chance: 100,
//       description: "Causa 10% de dano por turno",
//       target: "self",
//     };

//     effectManager.applyEffect(effect1, nexian, messages);
//     effectManager.applyEffect(effect2, nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(2);
//     expect(nexian.getEffectiveStat("atk")).toBeCloseTo(12); // 10 * 1.2
//     expect(nexian.stats.hp).toBeCloseTo(90); // 100 - 10%

//     // Turno 1
//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(2);
//     expect(nexian.activeEffects[0].remainingTurns).toBe(1); // Attack Boost
//     expect(nexian.activeEffects[1].remainingTurns).toBe(2); // Poison
//     expect(nexian.stats.hp).toBeCloseTo(81); // 90 - 10% de 90

//     // Turno 2
//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(1); // Apenas Poison
//     expect(nexian.activeEffects[0].name).toBe("Poison");
//     expect(nexian.getEffectiveStat("atk")).toBe(10); // Attack Boost expirou
//     expect(nexian.stats.hp).toBeCloseTo(72.9); // 81 - 10% de 81

//     // Turno 3
//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(0);
//     expect(messages).toContain("⏳ O efeito Poison em Draco acabou!");
//   });

//   // Teste 14: Resiliência Elemental remove efeitos negativos
//   test("should remove negative effects with Resiliência Elemental", () => {
//     const messages: string[] = [];
//     const elementalNexian = new Nexian({
//       ...defaultNexianProps,
//       name: "Elemental",
//       race: "elemental",
//     });
//     const negativeEffect: Effect = {
//       name: "Poison",
//       statsChanges: [{ stat: "hp", value: -10, type: "percentage" }],
//       duration: 3,
//       chance: 100,
//       description: "Causa 10% de dano por turno",
//       target: "self",
//     };

//     effectManager.applyEffect(negativeEffect, elementalNexian, messages);
//     expect(elementalNexian.activeEffects).toHaveLength(1);
//     expect(elementalNexian.stats.hp).toBeCloseTo(90);

//     jest.spyOn(Math, "random").mockReturnValue(0.1); // 10% < 20%
//     messages.length = 0;
//     const result = mockPassiveManager.applyRacePassive!(
//       "turnStart",
//       elementalNexian,
//       undefined,
//       undefined,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "🌐 Elemental resistiu a os efeitos negativos!"
//     );
//     expect(elementalNexian.activeEffects).toHaveLength(0);
//     expect(messages).toContain("🧹 Efeito puramente negativo Poison removido!");

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   // Teste 15: Reaplicação de efeitos
//   test("should handle effect reapplication correctly", () => {
//     const messages: string[] = [];
//     const effect: Effect = {
//       name: "Attack Boost",
//       statsChanges: [{ stat: "atk", value: 20, type: "percentage" }],
//       duration: 2,
//       chance: 100,
//       description: "Aumenta atk em 20%",
//       target: "self",
//     };

//     effectManager.applyEffect(effect, nexian, messages);
//     expect(nexian.activeEffects[0].remainingTurns).toBe(2);

//     // Reaplicar no mesmo turno
//     messages.length = 0;
//     effectManager.applyEffect(effect, nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(1); // Não empilha
//     expect(nexian.activeEffects[0].remainingTurns).toBe(2); // Reinicia duração

//     // Turno 1
//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects[0].remainingTurns).toBe(1);

//     // Reaplicar no turno 2
//     messages.length = 0;
//     effectManager.applyEffect(effect, nexian, messages);
//     expect(nexian.activeEffects[0].remainingTurns).toBe(2); // Duração reiniciada
//   });

//   // Teste 16: Congelar impede ação por 1 turno
//   test("should prevent actions with Congelar for 1 turn", () => {
//     const messages: string[] = [];
//     jest.spyOn(Math, "random").mockReturnValue(0.1); // 10% < 15%

//     const result = mockPassiveManager.applyElementPassive!(
//       "onHit",
//       nexian,
//       { ...mockSkill, element: "ice" },
//       enemy,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(enemy.activeEffects[0].name).toBe("freeze");
//     expect(enemy.activeEffects[0].remainingTurns).toBe(1);

//     // Turno 1: Congelar ativo
//     const attackResult = battleActor.attack(enemy, nexian, {
//       ...mockSkill,
//       element: "fire",
//     });
//     expect(attackResult.finalDamage).toBe(0);
//     expect(attackResult.messages).toContain(
//       "❄️ Sylphira não pode atacar pois está congelado!"
//     );

//     // Turno 2: Efeito expira
//     messages.length = 0;
//     effectManager.processActiveEffects(enemy, messages);
//     expect(enemy.activeEffects).toHaveLength(0);
//     expect(messages).toContain("⏳ O efeito freeze em Sylphira acabou!");

//     const attackResultAfter = battleActor.attack(enemy, nexian, {
//       ...mockSkill,
//       element: "fire",
//     });
//     expect(attackResultAfter.finalDamage).toBeGreaterThan(0);
//     expect(attackResultAfter.messages).not.toContain(
//       "❄️ Sylphira não pode atacar pois está congelado!"
//     );

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   // Teste 17: Efeitos com chance de aplicação
//   test("should respect effect application chance", () => {
//     const messages: string[] = [];
//     const effect: Effect = {
//       name: "Test Effect",
//       statsChanges: [{ stat: "atk", value: 10, type: "percentage" }],
//       duration: 2,
//       chance: 50,
//       description: "50% de chance de aumentar atk",
//       target: "self",
//     };

//     jest.spyOn(Math, "random").mockReturnValue(0.4); // 40% < 50%
//     effectManager.applyEffect(effect, nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(1);
//     expect(nexian.getEffectiveStat("atk")).toBeCloseTo(11);

//     messages.length = 0;
//     nexian.setEffects([]);
//     jest.spyOn(Math, "random").mockReturnValue(0.6); // 60% > 50%
//     effectManager.applyEffect(effect, nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(0);
//     expect(messages).toContain(
//       "❌ Falha ao aplicar o efeito Test Effect em Draco!"
//     );

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   // Teste 18: Múltiplos efeitos com diferentes durações
//   test("should handle effects with different durations correctly", () => {
//     const messages: string[] = [];
//     const effect1: Effect = {
//       name: "Short Effect",
//       statsChanges: [{ stat: "atk", value: 10, type: "percentage" }],
//       duration: 1,
//       chance: 100,
//       description: "Aumenta atk por 1 turno",
//       target: "self",
//     };
//     const effect2: Effect = {
//       name: "Long Effect",
//       statsChanges: [{ stat: "def", value: 20, type: "percentage" }],
//       duration: 3,
//       chance: 100,
//       description: "Aumenta def por 3 turnos",
//       target: "self",
//     };

//     effectManager.applyEffect(effect1, nexian, messages);
//     effectManager.applyEffect(effect2, nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(2);
//     expect(nexian.getEffectiveStat("atk")).toBeCloseTo(11);
//     expect(nexian.getEffectiveStat("def")).toBeCloseTo(12);

//     // Turno 1
//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(1);
//     expect(nexian.activeEffects[0].name).toBe("Long Effect");
//     expect(nexian.getEffectiveStat("atk")).toBe(10); // Short Effect expirou
//     expect(nexian.getEffectiveStat("def")).toBeCloseTo(12);
//     expect(messages).toContain("⏳ O efeito Short Effect em Draco acabou!");

//     // Turno 2
//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects[0].remainingTurns).toBe(1);
//     expect(nexian.getEffectiveStat("def")).toBeCloseTo(12);

//     // Turno 3
//     messages.length = 0;
//     effectManager.processActiveEffects(nexian, messages);
//     expect(nexian.activeEffects).toHaveLength(0);
//     expect(messages).toContain("⏳ O efeito Long Effect em Draco acabou!");
//     expect(nexian.getEffectiveStat("def")).toBe(10);
//   });
// });

// // Testes para passivas de raça
// describe("EffectManager - Race Passives", () => {
//   let nexian: Nexian;
//   let enemy: Nexian;

//   beforeEach(() => {
//     effectManager = new EffectManager();
//     battleActor = new BattleActor(
//       effectManager,
//       mockPassiveManager as PassiveManager
//     );
//     nexian = new Nexian({ ...defaultNexianProps });
//     enemy = new Nexian({
//       ...defaultNexianProps,
//       name: "Sylphira",
//       race: "fairy",
//     });
//     jest.spyOn(battleActor as any, "checkEvasion").mockReturnValue(false);
//     jest.spyOn(console, "log").mockImplementation(() => {});
//   });

//   afterEach(() => {
//     jest.clearAllMocks();
//     jest.restoreAllMocks();
//   });

//   test("should apply Ilusões Mágicas with 15% chance onReceiveDamage", () => {
//     const messages: string[] = [];
//     jest.spyOn(Math, "random").mockReturnValue(0.1); // 10% < 15%

//     const result = mockPassiveManager.applyRacePassive!(
//       "onReceiveDamage",
//       enemy,
//       undefined,
//       undefined,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain("🧚 Sylphira ativou Ilusões Mágicas!");
//     expect(enemy.activeEffects).toHaveLength(1);
//     expect(enemy.activeEffects[0].name).toBe("Ilusões Mágicas");
//     expect(enemy.activeEffects[0].remainingTurns).toBe(1);
//     expect(messages).toContain(
//       "💫 Efeito Ilusões Mágicas aplicado em Sylphira"
//     );

//     jest.spyOn(Math, "random").mockReturnValue(0.2); // 20% > 15%
//     messages.length = 0;
//     enemy.setEffects([]);
//     const resultFail = mockPassiveManager.applyRacePassive!(
//       "onReceiveDamage",
//       enemy,
//       undefined,
//       undefined,
//       messages
//     );
//     expect(resultFail.effectApplied).toBe(false);
//     expect(resultFail.message).toContain(
//       "Falha ao ativar Ilusões Mágicas em Sylphira"
//     );
//     expect(enemy.activeEffects).toHaveLength(0);

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   test("should apply Fúria Selvagem with 25% chance onHit", () => {
//     const messages: string[] = [];
//     const beastNexian = new Nexian({
//       ...defaultNexianProps,
//       name: "Beast",
//       race: "beast",
//     });
//     jest.spyOn(Math, "random").mockReturnValue(0.2); // 20% < 25%

//     const result = mockPassiveManager.applyRacePassive!(
//       "onHit",
//       beastNexian,
//       enemy,
//       100,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "🐾 Beast atacou novamente com Fúria Selvagem, causando 30.00 de dano!"
//     );
//     expect(enemy.stats.hp).toBeCloseTo(70); // 100 - 30
//     expect(enemy.activeEffects).toHaveLength(1);
//     expect(enemy.activeEffects[0].name).toBe("Fúria Selvagem");
//     expect(messages).toContain("💫 Efeito Fúria Selvagem aplicado em Sylphira");

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   test("should apply Escudo Mecânico with 30% chance onReceiveDamage", () => {
//     const messages: string[] = [];
//     const mecaNexian = new Nexian({
//       ...defaultNexianProps,
//       name: "Meca",
//       race: "meca",
//     });
//     jest.spyOn(Math, "random").mockReturnValue(0.2); // 20% < 30%

//     const result = mockPassiveManager.applyRacePassive!(
//       "onReceiveDamage",
//       mecaNexian,
//       undefined,
//       100,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain("🤖 Meca gerou um Escudo Mecânico");
//     expect(mecaNexian.activeEffects).toHaveLength(1);
//     expect(mecaNexian.activeEffects[0].name).toBe("Escudo Mecânico");
//     expect(messages).toContain("💫 Efeito Escudo Mecânico aplicado em Meca");

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   test("should apply Portal Demoníaco with 25% chance onReceiveDamage", () => {
//     const messages: string[] = [];
//     const demonNexian = new Nexian({
//       ...defaultNexianProps,
//       name: "Demon",
//       race: "demon",
//     });
//     jest.spyOn(Math, "random").mockReturnValue(0.2); // 20% < 25%

//     const result = mockPassiveManager.applyRacePassive!(
//       "onReceiveDamage",
//       demonNexian,
//       enemy,
//       100,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "😈 Demon devolveu 50.00 de dano com Portal Demoníaco!"
//     );
//     expect(enemy.stats.hp).toBeCloseTo(50); // 100 - 50
//     expect(demonNexian.activeEffects).toHaveLength(1);
//     expect(demonNexian.activeEffects[0].name).toBe("Portal Demoníaco");
//     expect(messages).toContain("💫 Efeito Portal Demoníaco aplicado em Demon");

//     jest.spyOn(Math, "random").mockRestore();
//   });
// });

// // Testes para passivas de elemento
// describe("EffectManager - Element Passives", () => {
//   let nexian: Nexian;
//   let enemy: Nexian;

//   beforeEach(() => {
//     effectManager = new EffectManager();
//     battleActor = new BattleActor(
//       effectManager,
//       mockPassiveManager as PassiveManager
//     );
//     nexian = new Nexian({ ...defaultNexianProps });
//     enemy = new Nexian({
//       ...defaultNexianProps,
//       name: "Sylphira",
//       race: "fairy",
//     });
//     jest.spyOn(battleActor as any, "checkEvasion").mockReturnValue(false);
//     jest.spyOn(console, "log").mockImplementation(() => {});
//   });

//   afterEach(() => {
//     jest.clearAllMocks();
//     jest.restoreAllMocks();
//   });

//   test("should apply Fonte da Vida with 30% chance onHit", () => {
//     const messages: string[] = [];
//     jest.spyOn(Math, "random").mockReturnValue(0.2); // 20% < 30%

//     const result = mockPassiveManager.applyElementPassive!(
//       "onHit",
//       nexian,
//       { ...mockSkill, element: "water" },
//       undefined,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "💧 Draco se curou 5.00 de HP (Fonte da Vida)."
//     );
//     expect(nexian.stats.hp).toBeCloseTo(100); // 100 + 5 = 105, limitado a 100

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   test("should apply Carapaça Rochosa with 20% chance onHit when HP <= 30%", () => {
//     const messages: string[] = [];
//     nexian.stats.hp = 20; // <= 30% of 100
//     jest.spyOn(Math, "random").mockReturnValue(0.1); // 10% < 20%

//     const result = mockPassiveManager.applyElementPassive!(
//       "onHit",
//       nexian,
//       { ...mockSkill, element: "earth" },
//       undefined,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "🪨 Draco ativou Carapaça Rochosa! DEF +20%, VEL -5%."
//     );
//     expect(nexian.activeEffects).toHaveLength(1);
//     expect(nexian.activeEffects[0].name).toBe("Carapaça Rochosa");
//     expect(nexian.getEffectiveStat("def")).toBeCloseTo(12); // 10 * 1.2
//     expect(nexian.getEffectiveStat("vel")).toBeCloseTo(9.5); // 10 * 0.95
//     expect(messages).toContain("💫 Efeito Carapaça Rochosa aplicado em Draco");

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   test("should apply Vento Veloz with 25% chance onHit", () => {
//     const messages: string[] = [];
//     jest.spyOn(Math, "random").mockReturnValue(0.2); // 20% < 25%

//     const result = mockPassiveManager.applyElementPassive!(
//       "onHit",
//       nexian,
//       { ...mockSkill, element: "air" },
//       undefined,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "🌬️ Draco ativou Vento Veloz! VEL e AGILITY +10% por 3 turnos."
//     );
//     expect(nexian.activeEffects).toHaveLength(1);
//     expect(nexian.activeEffects[0].name).toBe("Vento Veloz");
//     expect(nexian.getEffectiveStat("vel")).toBeCloseTo(11); // 10 * 1.1
//     expect(messages).toContain("💫 Efeito Vento Veloz aplicado em Draco");

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   test("should apply Cegar with 50% chance onHit", () => {
//     const messages: string[] = [];
//     jest.spyOn(Math, "random").mockReturnValue(0.4); // 40% < 50%

//     const result = mockPassiveManager.applyElementPassive!(
//       "onHit",
//       nexian,
//       { ...mockSkill, element: "light" },
//       enemy,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain("💡 Sylphira foi cegado por 1 turno!");
//     expect(enemy.activeEffects).toHaveLength(1);
//     expect(enemy.activeEffects[0].name).toBe("blind");
//     expect(messages).toContain("💫 Efeito blind aplicado em Sylphira");

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   test("should apply Sugar Vida with 40% chance onHit", () => {
//     const messages: string[] = [];
//     jest.spyOn(Math, "random").mockReturnValue(0.3); // 30% < 40%

//     const result = mockPassiveManager.applyElementPassive!(
//       "onHit",
//       nexian,
//       { ...mockSkill, element: "shadow" },
//       enemy,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "🖤 Draco absorveu 5.00 de HP (Sugar Vida)."
//     );
//     expect(nexian.stats.hp).toBeCloseTo(100); // 100 + 5 = 105, limitado a 100
//     expect(enemy.stats.hp).toBeCloseTo(95); // 100 - 5

//     jest.spyOn(Math, "random").mockRestore();
//   });

//   test("should apply Natureza Curativa with 30% chance onHit", () => {
//     const messages: string[] = [];
//     jest.spyOn(Math, "random").mockReturnValue(0.2); // 20% < 30%

//     const result = mockPassiveManager.applyElementPassive!(
//       "onHit",
//       nexian,
//       { ...mockSkill, element: "forest" },
//       undefined,
//       messages
//     );
//     expect(result.effectApplied).toBe(true);
//     expect(result.message).toContain(
//       "🌿 Draco se curou 5.00 de HP (Natureza Curativa)."
//     );
//     expect(nexian.stats.hp).toBeCloseTo(100); // 100 + 5 = 105, limitado a 100

//     jest.spyOn(Math, "random").mockRestore();
//   });
// });
