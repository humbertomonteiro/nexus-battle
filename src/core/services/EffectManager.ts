import type { ActiveEffect, Effect, EffectBearer } from "../types/EffectTypes";

export class EffectManager {
  applyEffect(
    effect: Effect,
    target: EffectBearer
  ): { success: boolean; messages: string[] } {
    const messages: string[] = [];
    const chance = effect.chance ?? 100;
    const roll = Math.random() * 100;
    if (roll > chance) {
      messages.push(`❌ Falha ao aplicar ${effect.name} em ${target.name}`);
      return {
        success: false,
        messages,
      };
    }

    if (target.activeEffects.some((e) => e.name === effect.name)) {
      messages.push(
        `⚠️ ${effect.name} já está ativo em ${target.name}, não reaplicado.`
      );
      return {
        success: false,
        messages,
      };
    }

    // HP do efeito aplica UMA vez, na aplicação (cura/dano imediato).
    // Antes aplicava aqui e de novo a cada turno em processActiveEffects
    // (Fortaleza curava 2x; corrompida "permanente" drenava HP todo turno).
    // DoT de verdade usa hpPerTurn e é tratado em processActiveEffects.
    if (
      !effect.hpPerTurn &&
      effect.statsChanges.some((change) => change.stat === "hp")
    ) {
      let percentageTotal = 0;
      let fixedTotal = 0;

      for (const change of effect.statsChanges) {
        if (change.stat === "hp") {
          if (change.type === "percentage") {
            percentageTotal += change.value;
          } else if (change.type === "fixed") {
            fixedTotal += change.value;
          }
        }
      }

      const multiplier = Math.min(3, Math.max(0.25, 1 + percentageTotal / 100));
      const value =
        target.stats.hpMax * multiplier + fixedTotal - target.stats.hpMax;

      target.stats.hp = Math.min(
        target.stats.hpMax,
        Math.max(0, target.stats.hp + value)
      );
      if (value >= 0) {
        if (value > 0) {
          messages.push(
            `🌿 ${effect.name} curou ${value.toFixed(2)} de HP em ${
              target.name
            }!`
          );
        }
      } else {
        messages.push(
          `🔥 ${effect.name} causou ${Math.abs(value).toFixed(2)} de dano em ${
            target.name
          }!`
        );
      }
    }

    const active: ActiveEffect = {
      ...effect,
      remainingTurns: effect.duration,
    };

    target.setEffects([...target.activeEffects, active]);
    messages.push(`💫 Efeito ${effect.name} aplicado em ${target.name}`);
    return {
      success: true,
      messages,
    };
  }

  /**
   * Shield/barrier resistance (Humberto, 23/12): the defense itself
   * absorbs damage before HP — it grants no attributes. A powerful
   * hit also wears the defense counter down faster: pressure at or
   * above 75% of the original resistance costs 1 extra round, at or
   * above 150% (or a critical at 100%+) costs 2. A defense whose
   * counter reaches zero cracks and leaves, even with pool left.
   */
  absorbBarrier(
    bearer: EffectBearer,
    damage: number,
    options: { criticalMultiplier?: number } = {}
  ): {
    absorbed: number;
    remaining: number;
    blockedAll: boolean;
    wear: number;
    messages: string[];
  } {
    const messages: string[] = [];
    let remaining = damage;
    let absorbed = 0;
    let wear = 0;
    for (const effect of [...bearer.activeEffects]) {
      if (remaining <= 0) break;
      if (!effect.barrier || effect.barrier <= 0) continue;
      const incoming = remaining;
      const taken = Math.min(effect.barrier, remaining);
      effect.barrier -= taken;
      remaining -= taken;
      absorbed += taken;
      const label = effect.cardName ?? effect.name;
      const kindLabel = effect.defenseKind === "shield" ? "escudo" : "barreira";
      const maxPool = effect.barrierMax ?? Math.max(effect.barrier + taken, taken);
      const pressure = incoming / Math.max(1, maxPool);
      const extraWear =
        pressure >= 1.5 || ((options.criticalMultiplier ?? 1) > 1 && pressure >= 1)
          ? 2
          : pressure >= 0.75
            ? 1
            : 0;
      if (extraWear > 0 && effect.remainingTurns !== "all") {
        effect.defenseWear = (effect.defenseWear ?? 0) + extraWear;
        effect.remainingTurns = Math.max(0, effect.remainingTurns - extraWear);
        wear += extraWear;
      }
      if (effect.barrier <= 0) {
        bearer.setEffects(bearer.activeEffects.filter((e) => e !== effect));
        messages.push(
          `🛡️ ${label} (${kindLabel}) absorveu ${Math.round(taken)} e quebrou!`
        );
      } else if (effect.remainingTurns !== "all" && effect.remainingTurns <= 0) {
        bearer.setEffects(bearer.activeEffects.filter((e) => e !== effect));
        messages.push(
          `🛡️ ${label} (${kindLabel}) absorveu ${Math.round(taken)}, mas rachou com a força do golpe e caiu!`
        );
      } else {
        messages.push(
          `🛡️ ${label} (${kindLabel}) absorveu ${Math.round(taken)} de dano (${Math.round(effect.barrier)}/${Math.round(maxPool)} de resistência${
            extraWear > 0
              ? `; golpe forte desgastou −${extraWear} round${extraWear > 1 ? "s" : ""}, restam ${effect.remainingTurns}`
              : ""
          }).`
        );
      }
    }
    return {
      absorbed,
      remaining,
      blockedAll: damage > 0 && remaining <= 0,
      wear,
      messages,
    };
  }

  removeEffect(effectName: string, bearer: EffectBearer): string[] {
    const messages: string[] = [];
    const effect = bearer.activeEffects.find((e) => e.name === effectName);

    if (!effect) {
      messages.push(`Efeito ${effectName} não encontrado`);
      return messages;
    }

    const newEffects = bearer.activeEffects.filter(
      (e) => e.name !== effectName
    );
    bearer.setEffects(newEffects);
    messages.push(`⏳ O efeito ${effect.name} em ${bearer.name} acabou!`);

    return messages;
  }

  removeNegativeEffects(bearer: EffectBearer): string[] {
    const messages: string[] = [];
    const newEffects = bearer.activeEffects.filter((effect) => {
      const hasNegative = effect.statsChanges.some((e) => e.value < 0);
      const hasPositive = effect.statsChanges.some((e) => e.value > 0);

      if (hasNegative && !hasPositive) {
        messages.push(`🧹 Efeito puramente negativo ${effect.name} removido!`);
        return false;
      }
      return true;
    });
    bearer.setEffects(newEffects);
    return messages;
  }

  processActiveEffects(bearer: EffectBearer): string[] {
    const messages: string[] = [];
    for (const effect of [...bearer.activeEffects]) {

      if (
        effect.hpPerTurn &&
        effect.statsChanges.find((change) => change.stat === "hp")
      ) {
        let percentageTotal = 0;
        let fixedTotal = 0;

        // Somar modificadores apenas do efeito atual para hp
        for (const change of effect.statsChanges) {
          if (change.stat === "hp") {
            if (change.type === "percentage") {
              percentageTotal += change.value;
            } else if (change.type === "fixed") {
              fixedTotal += change.value;
            }
          }
        }

        // Calcular o valor de HP ajustado usando a lógica de getEffectiveStat
        const multiplier = Math.min(
          3,
          Math.max(0.25, 1 + percentageTotal / 100)
        );
        const value =
          bearer.stats.hpMax * multiplier + fixedTotal - bearer.stats.hpMax;

        // Aplicar a mudança de HP diretamente
        bearer.stats.hp = Math.min(
          bearer.stats.hpMax,
          Math.max(0, bearer.stats.hp + value)
        );
        if (value > 0) {
          messages.push(
            `🌿 ${effect.name} curou ${value.toFixed(2)} de HP em ${
              bearer.name
            }!`
          );
        } else {
          messages.push(
            `🔥 ${effect.name} causou ${Math.abs(value).toFixed(
              2
            )} de dano em ${bearer.name}!`
          );
        }
      }

      // Decrementar remainingTurns e remover se expirar
      if (effect.remainingTurns !== "all") {
        effect.remainingTurns = (effect.remainingTurns as number) - 1;

        if (effect.remainingTurns > 0) {
          messages.push(
            `Faltam ${effect.remainingTurns} para o efeito ${effect.name} acabar`
          );
        }
        if (effect.remainingTurns <= 0) {
          const messagesRemovedEffect = this.removeEffect(effect.name, bearer);
          messages.push(...messagesRemovedEffect);
        }
      }
    }

    return messages;
  }
}
