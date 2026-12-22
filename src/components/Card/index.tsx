import styles from "./card.module.css";
import type { NexianCard } from "../../core/types/CardsTypes";

const SLOT_META: Record<string, { icon: string; gradient: string }> = {
  rightHand: { icon: "⚔️", gradient: "linear-gradient(160deg, #261800 0%, #0e0800 100%)" },
  leftHand: { icon: "🛡️", gradient: "linear-gradient(160deg, #001a26 0%, #00080e 100%)" },
  head: { icon: "⛑️", gradient: "linear-gradient(160deg, #1a1a2e 0%, #0a0a14 100%)" },
  chest: { icon: "🦺", gradient: "linear-gradient(160deg, #14261a 0%, #060e08 100%)" },
  arms: { icon: "🧤", gradient: "linear-gradient(160deg, #26141e 0%, #0e060a 100%)" },
  legs: { icon: "🥾", gradient: "linear-gradient(160deg, #262014 0%, #0e0a06 100%)" },
  protection: { icon: "🔰", gradient: "linear-gradient(160deg, #0e2a26 0%, #04100e 100%)" },
};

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
  const meta = SLOT_META[card.slot] ?? SLOT_META.rightHand;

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
          {RARITY_LABELS[card.rarity] ?? card.rarity.toUpperCase()}{card.corrupted ? " · ☠️ CORROMPIDA" : ""}
        </span>
      </div>

      {/* Art */}
      <div className={styles.img} style={{ background: meta.gradient }}>
        <div className={styles.cardArtIcon}>{meta.icon}</div>
      </div>

      {/* Name + Description */}
      <div className={styles.info}>
        <span className={styles.name}>{card.name}</span>
        <div className={styles.description}>{card.description}</div>
      </div>

      {/* Slot footer */}
      <div className={styles.cardFooter}>
        <span className={styles.elementIcon}>
          {meta.icon} {SLOT_LABELS[card.slot]}{card.twoHanded ? " · duas mãos" : ""}
        </span>
        <span className={styles.durationBadge} title="Duração em rounds">
          ⏳ {card.durationTurns === "all" ? "∞" : `${card.durationTurns}r`}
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
