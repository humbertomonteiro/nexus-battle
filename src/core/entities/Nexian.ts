import type { ActiveEffect } from "../types/EffectTypes";
import { type NexianProps } from "../types/NexianTypes";
import type { ItemBag, StatType } from "../types/Types";

export class Nexian {
  constructor(private props: NexianProps) {
    this.props = {
      ...props,
      level: this.props.level || 0,
      exp: this.props.exp || 0,
      stage: this.props.stage || 1,
      synergy: this.props.synergy || 0,
      activeEffects: this.props.activeEffects || [],
      energyUniqueSkill: this.props.energyUniqueSkill || 0,
      // Etapa 1 (provisório): unique com 4 de energia p/ acontecer na
      // batalha; a unique sai na Etapa 2 (design v3).
      energyUniqueSkillMax: Math.min(4, this.props.energyUniqueSkillMax || 4),
      stats: {
        ...this.props.stats,
        hpMax: this.props.stats.hpMax || this.props.stats.hp,
      },
      temporaryStage: this.props.temporaryStage,
      temporaryStats: this.props.temporaryStats,
    };

    this.validation();
  }

  get name() {
    return this.props.name;
  }
  get race() {
    return this.props.race;
  }
  get element() {
    return this.props.element;
  }
  get level() {
    return this.props.level;
  }
  get exp() {
    return this.props.exp;
  }
  get stage() {
    return this.props.temporaryStage || this.props.stage;
  }
  get stats() {
    return this.props.temporaryStats || this.props.stats;
  }
  get skills() {
    switch (this.stage) {
      case 1:
        return this.props.skills.slice(0, 2);
      case 2:
        return this.props.skills.slice(0, 3);
      case 3:
        return this.props.skills;
      case 4:
        return [...this.props.skills, this.uniqueSkill];
      default:
        throw new Error("Invalid stage");
    }
  }
  get uniqueSkill() {
    return this.props.uniqueSkill;
  }
  get synergy() {
    return this.props.synergy;
  }
  get evolutionRequirements() {
    return this.props.evolutionRequirements;
  }
  get activeEffects() {
    return this.props.activeEffects;
  }
  get energyUniqueSkill() {
    return this.props.energyUniqueSkill;
  }
  get energyUniqueSkillMax() {
    return this.props.energyUniqueSkillMax;
  }

  getEffectiveStat(stat: StatType): number {
    // Obtém o valor base do stat (respeita temporaryStats da Nex Evolution)
    const base = this.stats[stat] || 0;

    // Calcula o total de modificadores percentuais e fixos
    let percentageTotal = 0;
    let fixedTotal = 0;

    // Itera sobre os efeitos ativos
    for (const effect of this.props.activeEffects) {
      if (effect.target === "self") {
        for (const change of effect.statsChanges) {
          if (change.stat === stat) {
            if (change.type === "percentage") {
              percentageTotal += change.value;
            } else if (change.type === "fixed") {
              fixedTotal += change.value;
            }
          }
        }
      }
    }

    // Aplica o multiplicador percentual (limitado entre 0.25 e 3)
    const multiplier = Math.min(3, Math.max(0.25, 1 + percentageTotal / 100));

    // Calcula o valor final: base * multiplicador + mudanças fixas
    const effectiveValue = base * multiplier + fixedTotal;

    // Retorna o valor arredondado, garantindo um mínimo de 1
    return Math.max(1, Math.round(effectiveValue));
  }

  setEffects(effects: ActiveEffect[]) {
    const validStatTypes: StatType[] = [
      "hp",
      "atk",
      "def",
      "vel",
      "agility",
      "critical",
      "resistanceElemental",
    ];

    effects.forEach((effect) => {
      if (
        effect.remainingTurns !== "all" &&
        effect.duration !== "all" &&
        effect.remainingTurns > effect.duration
      ) {
        throw new Error(
          `Invalid remainingTurns ${effect.remainingTurns} for effect ${effect.name}`
        );
      }
      if (effect.remainingTurns === "all" && effect.duration !== "all") {
        throw new Error(
          `Effect ${effect.name} with duration ${effect.duration} cannot have remainingTurns 'all'`
        );
      }
      effect.statsChanges.forEach((change) => {
        if (!validStatTypes.includes(change.stat)) {
          throw new Error(
            `Invalid stat ${change.stat} in effect ${effect.name}`
          );
        }
      });
    });

    this.props.activeEffects = effects;
  }

  hasEffect(name: string): boolean {
    return this.props.activeEffects.some((effect) => effect.name === name);
  }

  decrementEffects() {
    this.props.activeEffects = this.props.activeEffects.filter((effect) => {
      if (effect.remainingTurns === "all") {
        return true;
      }
      effect.remainingTurns -= 1;
      return effect.remainingTurns > 0;
    });
  }

  updateEnergyUniqueSkill(newEnergy: number, messages: string[] = []) {
    const cappedEnergy = Math.min(
      this.props.energyUniqueSkillMax!,
      Math.max(0, newEnergy)
    );
    this.props.energyUniqueSkill = cappedEnergy;
    messages.push(
      `${this.name} energia atualizada para ${cappedEnergy}/${this.props.energyUniqueSkillMax}`
    );
    return cappedEnergy;
  }

  updateSynergy(newSynergy: number) {
    this.props.synergy += newSynergy;
  }

  tryEvolve(playerBag: ItemBag[]): boolean {
    if (!this.props.stage) throw new Error("Stage empty");
    const nextStage = this.props.stage + 1;
    const requirement = this.props.evolutionRequirements.find(
      (req) => req.stage === nextStage
    );

    if (!requirement) {
      console.log(`${this.props.name} has no further evolutions.`);
      return false;
    }

    const { level, drop } = requirement;

    if (this.props.level < level) {
      console.log(
        `${this.props.name} needs level ${level} to evolve (current: ${this.props.level}).`
      );
      return false;
    }

    if (!playerBag.some((item) => item.name === drop && item.quantity > 0)) {
      console.log(`${this.props.name} needs ${drop} to evolve.`);
      return false;
    }

    this.props.stage = nextStage;
    this.props.stats = {
      ...requirement.newStats,
      hpMax: requirement.newStats.hpMax,
    };
    console.log(`${this.props.name} evolved to stage ${nextStage}!`);
    return true;
  }

  evolutionNex(newStage: number, synergyBattle: number) {
    if (newStage !== this.stage + 1 || newStage > 4) {
      console.log(`${this.props.name} cannot evolve to stage ${newStage}.`);
      return;
    }

    const synergy = this.props.synergy + synergyBattle;
    const evolution = this.props.evolutionRequirements.find(
      (e) => e.stage === newStage
    );

    if (!evolution) {
      console.log(`No evolution requirement for stage ${newStage}.`);
      return;
    }

    if (synergy < evolution.synergy) {
      console.log(
        `${this.props.name} needs synergy ${evolution.synergy} for Nex evolution (current: ${synergy}).`
      );
      return;
    }

    const hpPercentage = this.props.stats.hp / this.props.stats.hpMax;
    const newStats = {
      ...evolution.newStats,
      hp: evolution.newStats.hpMax * hpPercentage,
    };

    this.props.temporaryStage = newStage;
    this.props.temporaryStats = newStats;

    console.log(
      `++++++++++++++++++++++++\n${this.name.toUpperCase()} EVOLUÇÃO NEX!\n++++++++++++++++++++++++++`
    );
  }

  revertNexEvolution() {
    if (this.props.temporaryStage) {
      this.props.temporaryStage = undefined;
      this.props.temporaryStats = undefined;
      console.log(
        `${this.name} reverted to original stage ${this.props.stage}.`
      );
    }
  }

  private validation() {
    if (!this.props.uniqueSkill) {
      throw new Error("Unique skill is required");
    }

    if (this.props.skills.length !== 4) {
      throw new Error("Nexian must have exactly 4 skills");
    }

    if (this.props.evolutionRequirements.length !== 3) {
      throw new Error(
        "Evolution requirements must have exactly 3 entries (stages 2, 3, 4)"
      );
    }

    const validStages = [2, 3, 4];
    const stages = this.props.evolutionRequirements.map((req) => req.stage);

    // Validação de estágios inválidos
    for (const stage of stages) {
      if (!validStages.includes(stage)) {
        throw new Error(`Invalid stage ${stage} in evolution requirements`);
      }
    }

    // Validação de estágios únicos
    if (new Set(stages).size !== 3) {
      throw new Error(
        "Evolution requirements must include unique stages 2, 3, and 4"
      );
    }

    this.props.evolutionRequirements.forEach((req) => {
      if (!Number.isInteger(req.level) || req.level <= 0) {
        throw new Error(`Invalid level ${req.level} for stage ${req.stage}`);
      }
      if (!req.drop || req.drop.trim() === "") {
        throw new Error(`Drop is required for stage ${req.stage}`);
      }
      if (typeof req.synergy !== "number" || req.synergy < 0) {
        throw new Error(
          `Invalid synergy ${req.synergy} for stage ${req.stage}`
        );
      }
      if (
        !req.newStats ||
        typeof req.newStats.hp !== "number" ||
        typeof req.newStats.hpMax !== "number" ||
        typeof req.newStats.atk !== "number" ||
        typeof req.newStats.def !== "number" ||
        typeof req.newStats.vel !== "number" ||
        typeof req.newStats.agility !== "number" ||
        typeof req.newStats.critical !== "number" ||
        typeof req.newStats.resistanceElemental !== "number"
      ) {
        throw new Error(`Invalid stats for stage ${req.stage}`);
      }
    });
  }

  gainExp(amount: number): { leveledUp: boolean; newLevel: number; levelsGained: number } {
    if (this.props.level >= 80) return { leveledUp: false, newLevel: 80, levelsGained: 0 };
    this.props.exp += amount;
    let levelsGained = 0;
    while (this.props.level < 80) {
      const needed = this.props.level * 50 + 100;
      if (this.props.exp < needed) break;
      this.props.exp -= needed;
      this.props.level++;
      levelsGained++;
      this.props.stats.atk += 1;
      this.props.stats.def += 1;
      this.props.stats.hpMax += 2;
      this.props.stats.vel += 1;
    }
    return { leveledUp: levelsGained > 0, newLevel: this.props.level, levelsGained };
  }

  toDTO() {
    return this.props;
  }
}
