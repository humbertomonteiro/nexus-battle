import type { Nexian } from "../entities/Nexian";
import type { Player } from "../entities/Player";
import type { NexianCard, CardUseResult } from "../types/CardsTypes";
import type { ActiveEffect } from "../types/EffectTypes";
import type { EffectManager } from "./EffectManager";

export class CardManager {
  private usedCardIndices: Set<number> = new Set();

  constructor(
    private readonly player: Player,
    private readonly activeNexian: Nexian,
    private readonly effectManager: EffectManager
  ) {}

  canUseCard(card: NexianCard): { canUse: boolean; reason?: string } {
    if (card.manaCost > this.player.mana) {
      return {
        canUse: false,
        reason: `Mana insuficiente! Necessário: ${card.manaCost}, Disponível: ${this.player.mana}`,
      };
    }

    const cardIndex = this.player.deckBattle.indexOf(card);
    if (cardIndex === -1 || this.usedCardIndices.has(cardIndex)) {
      return {
        canUse: false,
        reason: `Carta ${card.name} não encontrada no deck`,
      };
    }

    return { canUse: true };
  }

  useCard(card: NexianCard, target: Nexian): CardUseResult {
    // 1. Validação
    const validation = this.canUseCard(card);
    if (!validation.canUse) {
      return this.createFailureResult(validation.reason!);
    }

    const result: CardUseResult = {
      success: false,
      message: "",
      healApplied: 0,
      damageApplied: 0,
      effectsApplied: [],
      manaConsumed: card.manaCost,
    };

    // 2. Verificar chance de sucesso (apenas para damage)
    let actionSuccess = true;
    if (card.type === "damage") {
      actionSuccess = Math.random() * 100 < card.chance;
    }

    // 3. Aplicar dano/cura
    if (actionSuccess) {
      if (card.type === "damage") {
        result.damageApplied = this.applyCardDamage(card, target);
        result.message = `${this.player.name} usou o card ${
          card.name
        } e causou ${result.damageApplied.toFixed(2)} de dano em ${
          target.name
        }!`;
      } else if (card.type === "heal") {
        result.healApplied = this.applyCardHeal(card, this.activeNexian);
        result.message = `${this.player.name} usou o card ${
          card.name
        } e curou ${result.healApplied.toFixed(2)} de HP em ${
          this.activeNexian.name
        }!`;
      }
      result.success = true;
    } else {
      result.message = `❌ ${card.name} falhou!`;
    }

    // 4. Aplicar efeitos de stats
    const effectsApplied = this.applyCardEffects(card, this.activeNexian);
    if (effectsApplied) {
      result.effectsApplied = card.statsChanges;
      result.success = true;
      if (card.type === "equipment") {
        result.message = `${this.player.name} usou o card ${card.name} e foi aplicado com sucesso em ${this.activeNexian.name}!`;
      }
    }

    // 5. Consumir recursos apenas se a ação principal ou efeitos foram bem-sucedidos
    if (result.success) {
      this.consumeCardResources(card);
    } else {
      result.manaConsumed = 0; // Não consome mana se a carta falhou
    }

    return result;
  }

  private createFailureResult(reason: string): CardUseResult {
    return {
      success: false,
      message: reason,
      healApplied: 0,
      damageApplied: 0,
      effectsApplied: [],
    };
  }

  private applyCardEffects(card: NexianCard, nexianPlayer: Nexian): boolean {
    if (card.statsChanges.length === 0) return false;

    const effectData: ActiveEffect = {
      name: `[Card] ${card.name}`,
      target: "self",
      // Duração da carta respeitada (antes nascia 1 e "5 turnos" durava ~1).
      duration: card.turnCooldown,
      statsChanges: card.statsChanges,
      remainingTurns: card.turnCooldown,
      description: "",
      chance: card.chance,
    };

    return this.effectManager.applyEffect(effectData, nexianPlayer).success;
  }

  private applyCardDamage(card: NexianCard, target: Nexian): number {
    if (card.type !== "damage") return 0;

    const damage = parseFloat(
      (target.stats.hpMax * (card.value / 100)).toFixed(2)
    );
    target.stats.hp = Math.max(
      0,
      parseFloat((target.stats.hp - damage).toFixed(2))
    );
    return damage;
  }

  private applyCardHeal(card: NexianCard, nexianPlayer: Nexian): number {
    if (card.type !== "heal") return 0;

    const heal = parseFloat(
      (nexianPlayer.stats.hpMax * (card.value / 100)).toFixed(2)
    );
    nexianPlayer.stats.hp = Math.min(
      nexianPlayer.stats.hpMax,
      parseFloat((nexianPlayer.stats.hp + heal).toFixed(2))
    );
    return heal;
  }

  private consumeCardResources(card: NexianCard): void {
    // Consumir mana
    if (card.manaCost > 0) {
      this.player.consumeMana(card.manaCost);
    }

    // Marcar carta como usada
    this.markCardAsUsed(card);
  }

  markCardAsUsed(card: NexianCard): void {
    const cardIndex = this.player.deckBattle.indexOf(card);
    if (cardIndex !== -1) {
      this.usedCardIndices.add(cardIndex);
    }
    // Remover permanentemente se maximumUses for 1
    if (card.maximumUses === 1) {
      const idx = this.player.deckBattle.indexOf(card);
      if (idx !== -1) {
        const newCards = [...this.player.deckBattle];
        newCards.splice(idx, 1);
        this.player.updateDeckBattle(newCards);
        // Recriar o índice de usedCardIndices pois o deck mudou de tamanho
        this.usedCardIndices = new Set(
          [...this.usedCardIndices]
            .filter((i) => i !== idx)
            .map((i) => (i > idx ? i - 1 : i))
        );
      }
    }
  }

  public getAvailableCards(): NexianCard[] {
    return this.player.deckBattle.filter(
      (_, index) => !this.usedCardIndices.has(index)
    );
  }

  public resetUsedCards(): void {
    this.usedCardIndices = new Set();
  }
}
