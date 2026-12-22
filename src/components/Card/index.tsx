import styles from "./card.module.css";
import { SlotIcon, HourglassIcon, SkullIcon } from "../../ui/icons";
import type { EquipmentSlot } from "../../core/types/CardsTypes";
import type { NexianCard } from "../../core/types/CardsTypes";

import { RARITY_LABELS, SLOT_LABELS } from "../../ui/labels";

interface CardProps {
  card: NexianCard;
  disabled?: boolean;
  /** "collection" — zoom in place (sem translateY), para grids com scroll */
  variant?: "collection";
  /** destaca a carta como parte do deck atual */
  inDeck?: boolean;
  onClick?: () => void;
}

export default function Card({ card, disabled, variant, inDeck, onClick }: CardProps) {
  const slot = (card.slot ?? "rightHand") as EquipmentSlot;

  return (
    <div
      className={[
        styles.container,
        styles[card.rarity],
        disabled ? styles.disabled : "",
        variant === "collection" ? styles.collection : "",
        inDeck ? styles.inDeck : "",
      ].join(" ")}
      onClick={onClick}
    >
      {/* Mana badge */}
      <div className={styles.manaCost}>{card.manaCost}</div>

      {/* Rarity label */}
      <div className={styles.cardTopRarity}>
        <span className={`${styles.rarityLabel} ${styles[`rarity_${card.rarity}`]}`}>
          {RARITY_LABELS[card.rarity] ?? card.rarity.toUpperCase()}{card.corrupted ? <> · <SkullIcon size={11} /> CORROMPIDA</> : ""}
        </span>
      </div>

      {/* Art */}
      <div className={styles.img}>
        <div className={styles.cardArtIcon}>
          <SlotIcon slot={slot} size={54} />
        </div>
      </div>

      {/* Name + Description */}
      <div className={styles.info}>
        <span className={styles.name}>{card.name}</span>
        <div className={styles.description}>{card.description}</div>
      </div>

      {/* Slot footer */}
      <div className={styles.cardFooter}>
        <span className={styles.elementIcon}>
          <SlotIcon slot={slot} size={13} /> {SLOT_LABELS[card.slot]}{card.twoHanded ? " · duas mãos" : ""}
        </span>
        <span className={styles.durationBadge} title="Duração em rounds">
          <HourglassIcon size={12} /> {card.durationTurns === "all" ? "∞" : `${card.durationTurns}r`}
        </span>
      </div>

      {/* In-deck badge overlay */}
      {inDeck && (
        <div className={styles.inDeckOverlay}>
          <span className={styles.inDeckBadge}>✓ DECK</span>
        </div>
      )}
    </div>
  );
}
