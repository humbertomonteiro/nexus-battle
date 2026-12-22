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

  useCard(card: NexianCard, _target: Nexian): CardUseResult {
    const validation = this.canUseCard(card);
    if (!validation.canUse) {
      return this.createFailureResult(validation.reason!);
    }

    // Cards are stored equipment materialized on the partner; they
    // never deal damage and never restore HP.
    const applied = this.applyCardEffects(card, this.activeNexian);
    if (!applied) {
      return this.createFailureResult(
        `${card.name} já está ativo em ${this.activeNexian.name}`
      );
    }

    this.consumeCardResources(card);
    return {
      success: true,
      message: `${this.player.name} materializou ${card.name} em ${this.activeNexian.name}!`,
      effectsApplied: card.statsChanges,
      manaConsumed: card.manaCost,
    };
  }

  private createFailureResult(reason: string): CardUseResult {
    return { success: false, message: reason, effectsApplied: [] };
  }

  private applyCardEffects(card: NexianCard, nexianPlayer: Nexian): boolean {
    if (card.statsChanges.length === 0) return false;

    const effectData: ActiveEffect = {
      name: `[Card] ${card.name}`,
      target: "self",
      // Duração da carta respeitada (antes nascia 1 e "5 turnos" durava ~1).
      duration: card.durationTurns,
      statsChanges: card.statsChanges,
      remainingTurns: card.durationTurns,
      description: "",
      chance: 100,
    };

    return this.effectManager.applyEffect(effectData, nexianPlayer).success;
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
