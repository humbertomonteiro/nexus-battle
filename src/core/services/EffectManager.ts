import type { ActiveEffect, Effect, EffectBearer } from "../types/EffectTypes";

export class EffectManager {
  applyEffect(
    effect: Effect,
    target: EffectBearer
  ): { success: boolean; messages: string[] } {
    const messages: string[] = [];
    // A skill with no effect (physical strike, heal technique) must
    // not announce a failed application every hit (25/12).
    const hasEffect =
      effect.statsChanges.length > 0 ||
      effect.blocksAttack ||
      effect.kind === "charge" ||
      effect.kind === "cooldown" ||
      effect.slot !== undefined ||
      (effect.resistance ?? 0) > 0;
    if (!hasEffect || effect.duration === 0) {
      return { success: false, messages };
    }
    const chance = effect.chance ?? 100;
    if (chance <= 0) return { success: false, messages };
    const roll = Math.random() * 100;
    if (roll > chance) {
      messages.push(`❌ Falha ao aplicar ${effect.name} em ${target.name}`);
      return {
        success: false,
        messages,
      };
    }

    // Equipment copies in different hands coexist (two shields,
    // Humberto 30/12); same name only blocks the same slot.
    const existing = target.activeEffects.find(
      (e) =>
        e.name === effect.name &&
        (!effect.slot || !e.slot || e.slot === effect.slot)
    );
    if (existing) {
      // Self buffs/debuffs refresh instead of stacking (25/12 cap).
      if (effect.refreshable && !existing.slot) {
        existing.remainingTurns = effect.duration;
        existing.duration = effect.duration;
        existing.statsChanges = effect.statsChanges;
        existing.description = effect.description;
        if (effect.supportShield) {
          // Muralha não acumula: renova até o teto da nova, nunca soma.
          existing.resistanceMax = effect.resistanceMax ?? effect.resistance;
          existing.resistance = Math.max(
            existing.resistance ?? 0,
            effect.resistance ?? 0
          );
          existing.supportShield = true;
        }
        return { success: true, messages };
      }
      if (effect.kind !== "cooldown") {
        messages.push(
          `⚠️ ${effect.name} já está ativo em ${target.name}, não reaplicado.`
        );
      }
      return {
        success: false,
        messages,
      };
    }

    // HP do efeito aplica UMA vez, na aplicação (cura/dano imediato).
    // Antes aplicava aqui e de novo a cada turno em processActiveEffects
    // (Fortaleza curava 2x; biológica "permanente" drenava HP todo turno).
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
    if (effect.kind !== "cooldown" && effect.kind !== "charge") {
      messages.push(`💫 Efeito ${effect.name} aplicado em ${target.name}`);
    }
    return {
      success: true,
      messages,
    };
  }

  /**
   * Shield resistance (Humberto, 23/12): the shield itself
   * absorbs damage before HP — it grants no attributes. Duration
   * wear by hit pressure is gone (25/12): only a critical hit
   * knocks 1 extra duration off armor pieces, handled in Battle.
   */
  absorbDefense(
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
    // Escudo de card absorve primeiro; a Muralha de suporte é a
    // segunda camada, ao lado do HP (Fase 10).
    const pools = [...bearer.activeEffects].sort(
      (a, b) => Number(Boolean(a.supportShield)) - Number(Boolean(b.supportShield))
    );
    for (const effect of pools) {
      if (remaining <= 0) break;
      if (!effect.resistance || effect.resistance <= 0) continue;
      const taken = Math.min(effect.resistance, remaining);
      effect.resistance -= taken;
      remaining -= taken;
      absorbed += taken;
      const label = effect.cardName ?? effect.name;
      const maxPool = effect.resistanceMax ?? Math.max(effect.resistance + taken, taken);
      void options;
      if (effect.resistance <= 0) {
        bearer.setEffects(bearer.activeEffects.filter((e) => e !== effect));
        messages.push(
          effect.supportShield
            ? `🧱 Muralha absorveu ${Math.round(taken)} e caiu!`
            : `🛡️ ${label} (escudo) absorveu ${Math.round(taken)} e quebrou!`
        );
      } else if (effect.remainingTurns !== "all" && effect.remainingTurns <= 0) {
        bearer.setEffects(bearer.activeEffects.filter((e) => e !== effect));
        messages.push(
          `🛡️ ${label} (escudo) absorveu ${Math.round(taken)}, mas rachou com a força do golpe e caiu!`
        );
      } else {
        messages.push(
          effect.supportShield
            ? `🧱 Muralha absorveu ${Math.round(taken)} de dano (${Math.round(effect.resistance)}/${Math.round(maxPool)} de vida extra).`
            : `🛡️ ${label} (escudo) absorveu ${Math.round(taken)} de dano (${Math.round(effect.resistance)}/${Math.round(maxPool)} de resistência).`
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

  /**
   * Purification (Água, 25/12): removes up to `limit` harmful status
   * effects. Equipment, cooldown markers and charges never count as
   * negative; eletrocutado counts via its negative flag.
   */
  removeNegativeEffects(
    bearer: EffectBearer,
    limit: number = Number.POSITIVE_INFINITY
  ): string[] {
    const messages: string[] = [];
    let removed = 0;
    const newEffects = bearer.activeEffects.filter((effect) => {
      if (removed >= limit) return true;
      if (effect.slot || effect.kind === "cooldown" || effect.kind === "charge")
        return true;
      const hasNegative =
        effect.negative || effect.statsChanges.some((e) => e.value < 0);
      const hasPositive = effect.statsChanges.some((e) => e.value > 0);
      if (hasNegative && !hasPositive) {
        removed++;
        messages.push(`🧹 Efeito negativo ${effect.name} removido de ${bearer.name}!`);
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
            `🌿 ${effect.name} curou ${Math.round(value)} de HP em ${bearer.name}!`
          );
        } else if (value < 0) {
          messages.push(
            `🔥 ${effect.name} causou ${Math.round(Math.abs(value))} de dano em ${bearer.name}!`
          );
        }
      }

      // Decrementar remainingTurns e remover se expirar. Sem spam de
      // contagem regressiva: o contador fica no ícone do efeito.
      if (effect.remainingTurns !== "all") {
        effect.remainingTurns = (effect.remainingTurns as number) - 1;
        if (effect.remainingTurns <= 0) {
          if (effect.kind === "cooldown") {
            bearer.setEffects(
              bearer.activeEffects.filter((e) => e !== effect)
            );
          } else {
            messages.push(...this.removeEffect(effect.name, bearer));
          }
        }
      }
    }

    return messages;
  }
}
