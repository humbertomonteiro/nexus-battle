import type { Nexian } from "../entities/Nexian";
import type { Player } from "../entities/Player";
import {
  isCorruptedCard,
  type NexianCard,
  type CardUseResult,
  type EquipmentSlot,
} from "../types/CardsTypes";
import type { ActiveEffect, EffectBearer } from "../types/EffectTypes";
import type { EffectManager } from "./EffectManager";
import { biologicalMatchExtraPercent } from "./CardCreation";
import {
  EMPTY_RELIC_BONUS,
  type RelicBonus,
} from "./Relics";

const HAND_SLOTS: EquipmentSlot[] = ["rightHand", "leftHand"];

/**
 * Synergy a materialized card generates (Humberto, 23/12): cards never
 * consume or scale with synergy — materializing feeds the pair, more
 * for rarer cards and more mana spent. Common 9 + 2/mana (11-13),
 * rare 11 + 2/mana (15-19, the cheap band at 15), legendary 13 +
 * 2/mana (19-27, cheap band 19-21). Corrupted pays HP instead of
 * mana: 8 + 1 per full 5% of HP paid (13-15) — the pact feeds
 * synergy too, between common and rare. With the 10-card starter,
 * synergy 100 (automatic evolution, once per battle) is reachable in
 * a well-played battle around rounds 5-7.
 */
export function cardSynergyGain(card: NexianCard): number {
  // Sinérgico affix (Fase 5): +5 synergy per chosen affix.
  const affixBonus =
    5 * (card.forge?.affixes.filter((a) => a === "synergic").length ?? 0);
  if (isCorruptedCard(card)) {
    return 8 + Math.floor((card.hpCostPercent ?? 0) / 5) + affixBonus;
  }
  const base =
    card.rarity === "legendary" ? 13 : card.rarity === "rare" ? 11 : 9;
  return base + 2 * card.manaCost + affixBonus;
}

/** Slots an active equipment effect occupies (two-handed = both hands). */
export function occupiedSlots(effect: ActiveEffect): EquipmentSlot[] {
  if (!effect.slot) return [];
  if (effect.twoHanded) return [...HAND_SLOTS];
  return [effect.slot];
}

/** Equipped shield (pool piece); fallback covers effects built before cardType. */
export function isShieldEffect(effect: ActiveEffect): boolean {
  return (
    effect.cardType === "shield" ||
    (!effect.cardType &&
      Boolean(effect.slot && HAND_SLOTS.includes(effect.slot)) &&
      (effect.resistanceMax ?? effect.resistance ?? 0) > 0 &&
      !effect.armorSubclass)
  );
}

/** Equipped weapon in a hand (what a reactive shield may discard). */
export function isWeaponEffect(effect: ActiveEffect): boolean {
  return (
    effect.cardType === "weapon" ||
    (!effect.cardType &&
      Boolean(effect.slot && HAND_SLOTS.includes(effect.slot)) &&
      !isShieldEffect(effect) &&
      !effect.armorSubclass)
  );
}

/**
 * Equipment cards and body slots (design v3, section 5; Etapa 2.2).
 * One item per slot; equipping over an occupied slot discards the
 * previous item (it does not return to hand); a two-handed weapon
 * occupies both hands and discards whatever was in them (and vice
 * versa). A one-handed item whose hand is taken goes to the free hand
 * when there is one (two swords, no shield). Duration counters live on
 * the active effect and tick down in EffectManager.
 */
export class CardManager {
  private usedCardIndices: Set<number> = new Set();

  /** Resistance pool a card materializes with (fixed by rarity, never
   *  scaled by synergy — Humberto, 23/12: cards do not use synergy,
   *  they generate it). */
  resistancePoolFor(card: NexianCard): number | undefined {
    if (!card.resistancePool) return card.resistancePool;
    const percent = this.hammerPercentFor(card) + this.shieldPoolPercent;
    return percent > 0
      ? Math.round(card.resistancePool * (1 + percent / 100))
      : card.resistancePool;
  }

  constructor(
    private readonly player: Player,
    // Kept for call-site compatibility; equipment always follows the
    // player's current active nexian, not the battle's initial one.
    _initialNexian: Nexian,
    private readonly effectManager: EffectManager,
    /** Martelo relic (Fase 5.6): card effect % + duration bonus. */
    private readonly relicBonus: RelicBonus = EMPTY_RELIC_BONUS,
    /** Build Escudo grau I+: +20% de pool. */
    private readonly shieldPoolPercent: number = 0
  ) {}

  /** Hammer % that applies to a card type (weapon vs armor/shield). */
  private hammerPercentFor(card: NexianCard): number {
    const typed =
      card.cardType === "weapon"
        ? this.relicBonus.weaponCardPercent
        : this.relicBonus.armorCardPercent;
    return Math.min(30, typed + this.relicBonus.allCardPercent);
  }

  private get nexian(): Nexian {
    return this.player.activeNexian;
  }

  /** Active equipment on a wearer (partner or human), one per item. */
  getEquipped(wearer: EffectBearer = this.nexian): ActiveEffect[] {
    return wearer.activeEffects.filter((e) => e.slot);
  }

  /** Equipment currently occupying a slot, if any. */
  equipmentInSlot(
    slot: EquipmentSlot,
    wearer: EffectBearer = this.nexian
  ): ActiveEffect | undefined {
    return this.getEquipped(wearer).find((e) =>
      occupiedSlots(e).includes(slot)
    );
  }

  /**
   * HP a biological card charges the partner (0 for normal
   * cards): base parcel + extra when the piece repeats the
   * partner's people or element, both together more (26/12).
   */
  hpCostPercentFor(card: NexianCard): number {
    if (!card.hpCostPercent) return 0;
    const identity =
      card.biological ??
      (card.modifiers?.biologicalSkill
        ? {
            people: card.modifiers.biologicalSkill.people,
            element: card.modifiers.biologicalSkill.element,
          }
        : undefined);
    return (
      card.hpCostPercent +
      biologicalMatchExtraPercent(
        identity,
        {
          people: this.nexian.people,
          elements: [this.nexian.element, this.nexian.secondaryElement].filter(
            (e): e is NonNullable<typeof e> => Boolean(e)
          ),
        },
        "equip"
      )
    );
  }

  hpCostFor(card: NexianCard): number {
    const percent = this.hpCostPercentFor(card);
    if (!percent) return 0;
    return Math.ceil((this.nexian.stats.hpMax * percent) / 100);
  }

  canUseCard(card: NexianCard): { canUse: boolean; reason?: string } {
    const hpCost = this.hpCostFor(card);
    if (hpCost > 0 && this.nexian.stats.hp <= hpCost) {
      return {
        canUse: false,
        reason: `HP insuficiente para o pacto! Custa ${hpCost} de HP, ${this.nexian.name} tem ${Math.floor(this.nexian.stats.hp)}.`,
      };
    }
    if (card.manaCost > this.player.mana) {
      return {
        canUse: false,
        reason: `Mana insuficiente! Necessário: ${card.manaCost}, Disponível: ${this.player.mana}`,
      };
    }

    const cardIndex = this.player.deckBattle.findIndex(
      (deckCard, index) =>
        deckCard.name === card.name && !this.usedCardIndices.has(index)
    );
    if (cardIndex === -1) {
      return {
        canUse: false,
        reason: `Carta ${card.name} não encontrada no deck`,
      };
    }

    return { canUse: true };
  }

  useCard(
    card: NexianCard,
    wearer: EffectBearer = this.nexian,
    preferredSlot?: EquipmentSlot
  ): CardUseResult {
    const validation = this.canUseCard(card);
    if (!validation.canUse) {
      return this.createFailureResult(validation.reason!);
    }

    // Cards are stored equipment materialized on the partner or on
    // the human; they never deal damage and never restore HP.
    const applied = this.applyCardEffects(card, wearer, preferredSlot);
    if (!applied) {
      return this.createFailureResult(
        `${card.name} já está ativo em ${wearer.name}`
      );
    }

    const hpConsumed = this.consumeCardResources(card);
    const discarded = applied.discardedNames;
    return {
      success: true,
      message:
        `${this.player.name} materializou ${card.name} em ${wearer.name}!` +
        (hpConsumed > 0 ? ` O pacto cobrou ${hpConsumed} de HP.` : "") +
        (discarded.length > 0
          ? ` ${discarded.join(" e ")} foi descartado.`
          : ""),
      effectsApplied: card.statsChanges,
      manaConsumed: card.manaCost,
      hpConsumed,
    };
  }

  private createFailureResult(reason: string): CardUseResult {
    return { success: false, message: reason, effectsApplied: [] };
  }

  /**
   * Resolves where the card lands and which equipped items it discards.
   * One-handed item with its hand taken uses the free hand; otherwise
   * the occupant of the target slot(s) is discarded.
   */
  private resolvePlacement(
    card: NexianCard,
    wearer: EffectBearer,
    preferredSlot?: EquipmentSlot
  ): { slot: EquipmentSlot; discarded: ActiveEffect[] } {
    if (card.twoHanded) {
      const discarded = this.getEquipped(wearer).filter((e) =>
        occupiedSlots(e).some((s) => HAND_SLOTS.includes(s))
      );
      return { slot: "rightHand", discarded };
    }
    if (HAND_SLOTS.includes(card.slot)) {
      const orderedHands = [
        ...(preferredSlot && HAND_SLOTS.includes(preferredSlot)
          ? [preferredSlot]
          : []),
        card.slot,
        ...HAND_SLOTS,
      ].filter((slot, index, all) => all.indexOf(slot) === index);
      // Shield (Humberto, 30/12): the equipped one already uses its
      // pool, so a new shield takes a free hand or discards a weapon
      // -- it only replaces a shield when both hands already hold
      // shields (own-turn materialization; reaction is inactive then).
      if (card.cardType === "shield") {
        for (const slot of orderedHands) {
          if (!this.equipmentInSlot(slot, wearer))
            return { slot, discarded: [] };
        }
        for (const slot of orderedHands) {
          const occupant = this.equipmentInSlot(slot, wearer);
          if (occupant && isWeaponEffect(occupant))
            return { slot, discarded: [occupant] };
        }
        const slot = orderedHands[0];
        const occupant = this.equipmentInSlot(slot, wearer);
        return { slot, discarded: occupant ? [occupant] : [] };
      }
      const occupant = this.equipmentInSlot(card.slot, wearer);
      if (!occupant) return { slot: card.slot, discarded: [] };
      const otherHand = HAND_SLOTS.find((s) => s !== card.slot)!;
      if (!this.equipmentInSlot(otherHand, wearer)) {
        return { slot: otherHand, discarded: [] };
      }
      return { slot: card.slot, discarded: [occupant] };
    }
    const occupant = this.equipmentInSlot(card.slot, wearer);
    return { slot: card.slot, discarded: occupant ? [occupant] : [] };
  }

  private applyCardEffects(
    card: NexianCard,
    wearer: EffectBearer,
    preferredSlot?: EquipmentSlot
  ): { discardedNames: string[] } | null {
    if (
      card.statsChanges.length === 0 &&
      !card.modifiers &&
      !this.resistancePoolFor(card)
    )
      return null;

    const { slot, discarded } = this.resolvePlacement(
      card,
      wearer,
      preferredSlot
    );
    // Re-materializing the same card in the same slot replaces its
    // own previous item; a second copy in the other hand coexists
    // (two shields, Humberto 30/12).
    const sameCard = this.getEquipped(wearer).filter(
      (e) =>
        e.cardName === card.name &&
        e.slot === slot &&
        !discarded.includes(e)
    );
    const toDiscard = [...discarded, ...sameCard];
    if (toDiscard.length > 0) {
      wearer.setEffects(
        wearer.activeEffects.filter((e) => !toDiscard.includes(e))
      );
    }

    // Martelo (Fase 5.6): materialized card effect grows by the
    // hammer % for its type; duration variant adds rounds. Only
    // positive changes grow -- a self-debuff payment stays as paid.
    const hammerPercent = this.hammerPercentFor(card);
    const durationTurns =
      card.durationTurns + this.relicBonus.cardDurationBonus;
    const statsChanges =
      hammerPercent > 0
        ? card.statsChanges.map((change) =>
            change.value > 0
              ? {
                  ...change,
                  value:
                    Math.round(change.value * (1 + hammerPercent / 100) * 10) /
                    10,
                }
              : change
          )
        : card.statsChanges;
    const effectData: ActiveEffect = {
      name: `[Card] ${card.name}`,
      target: "self",
      duration: durationTurns,
      statsChanges,
      remainingTurns: durationTurns,
      description: card.description,
      chance: 100,
      slot,
      cardName: card.name,
      cardType: card.cardType,
      twoHanded: card.twoHanded ?? false,
      resistance: this.resistancePoolFor(card),
      resistanceMax: this.resistancePoolFor(card),
      defenseWear: 0,
      modifiers: card.modifiers,
      biological: card.biological,
      armorSubclass: card.armorSubclass,
      cardRarity: card.rarity,
      cardManaCost: card.manaCost,
      cardHpCostPercent: this.hpCostPercentFor(card) || card.hpCostPercent,
      synergyGain: cardSynergyGain(card),
    };

    const result = this.effectManager.applyEffect(effectData, wearer);
    if (!result.success) return null;
    return {
      discardedNames: toDiscard.map((e) => e.cardName ?? e.name),
    };
  }

  private consumeCardResources(card: NexianCard): number {
    if (card.manaCost > 0) {
      this.player.consumeMana(card.manaCost);
    }
    // Corrupted cards pay high HP instead of mana and stay in the deck
    // for the next battle (they only expire by duration, like any card).
    const hpCost = this.hpCostFor(card);
    if (hpCost > 0) {
      this.nexian.stats.hp = Math.max(1, this.nexian.stats.hp - hpCost);
    }
    this.markCardAsUsed(card);
    return hpCost;
  }

  markCardAsUsed(card: NexianCard): void {
    const cardIndex = this.player.deckBattle.findIndex(
      (deckCard, index) =>
        deckCard.name === card.name && !this.usedCardIndices.has(index)
    );
    if (cardIndex !== -1) {
      this.usedCardIndices.add(cardIndex);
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
