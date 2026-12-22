import type { Nexian } from "../entities/Nexian";
import type { ActiveEffect, Effect } from "../types/EffectTypes";

export class EffectManager {
  applyEffect(
    effect: Effect,
    target: Nexian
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
   * Barrier pool (protection slot, Fortaleza): absorbs damage before HP,
   * in equip order. A barrier that reaches 0 breaks and leaves its slot.
   */
  absorbBarrier(
    nexian: Nexian,
    damage: number
  ): { absorbed: number; remaining: number; blockedAll: boolean; messages: string[] } {
    const messages: string[] = [];
    let remaining = damage;
    let absorbed = 0;
    for (const effect of [...nexian.activeEffects]) {
      if (remaining <= 0) break;
      if (!effect.barrier || effect.barrier <= 0) continue;
      const taken = Math.min(effect.barrier, remaining);
      effect.barrier -= taken;
      remaining -= taken;
      absorbed += taken;
      const label = effect.cardName ?? effect.name;
      if (effect.barrier <= 0) {
        nexian.setEffects(nexian.activeEffects.filter((e) => e !== effect));
        messages.push(`🔰 A barreira de ${label} absorveu ${Math.round(taken)} e quebrou!`);
      } else {
        messages.push(
          `🔰 A barreira de ${label} absorveu ${Math.round(taken)} de dano (${Math.round(effect.barrier)} restantes).`
        );
      }
    }
    return {
      absorbed,
      remaining,
      blockedAll: damage > 0 && remaining <= 0,
      messages,
    };
  }

  removeEffect(effectName: string, nexian: Nexian): string[] {
    const messages: string[] = [];
    const effect = nexian.activeEffects.find((e) => e.name === effectName);

    if (!effect) {
      messages.push(`Efeito ${effectName} não encontrado`);
      return messages;
    }

    const newEffects = nexian.activeEffects.filter(
      (e) => e.name !== effectName
    );
    nexian.setEffects(newEffects);
    messages.push(`⏳ O efeito ${effect.name} em ${nexian.name} acabou!`);

    return messages;
  }

  removeNegativeEffects(nexian: Nexian): string[] {
    const messages: string[] = [];
    const newEffects = nexian.activeEffects.filter((effect) => {
      const hasNegative = effect.statsChanges.some((e) => e.value < 0);
      const hasPositive = effect.statsChanges.some((e) => e.value > 0);

      if (hasNegative && !hasPositive) {
        messages.push(`🧹 Efeito puramente negativo ${effect.name} removido!`);
        return false;
      }
      return true;
    });
    nexian.setEffects(newEffects);
    return messages;
  }

  processActiveEffects(nexian: Nexian): string[] {
    const messages: string[] = [];
    for (const effect of [...nexian.activeEffects]) {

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
          nexian.stats.hpMax * multiplier + fixedTotal - nexian.stats.hpMax;

        // Aplicar a mudança de HP diretamente
        nexian.stats.hp = Math.min(
          nexian.stats.hpMax,
          Math.max(0, nexian.stats.hp + value)
        );
        if (value > 0) {
          messages.push(
            `🌿 ${effect.name} curou ${value.toFixed(2)} de HP em ${
              nexian.name
            }!`
          );
        } else {
          messages.push(
            `🔥 ${effect.name} causou ${Math.abs(value).toFixed(
              2
            )} de dano em ${nexian.name}!`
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
          const messagesRemovedEffect = this.removeEffect(effect.name, nexian);
          messages.push(...messagesRemovedEffect);
        }
      }
    }

    return messages;
  }
}
