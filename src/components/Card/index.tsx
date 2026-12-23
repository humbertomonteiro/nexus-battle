import styles from "./card.module.css";
import { FamilyIcon, HourglassIcon } from "../../ui/icons";
import type { NexianCard } from "../../core/types/CardsTypes";
import { FAMILY_LABELS, RARITY_LABELS, SLOT_LABELS } from "../../ui/labels";

interface CardProps {
  card: NexianCard;
  disabled?: boolean;
  /** "collection" — zoom in place (sem translateY), para grids com scroll */
  variant?: "collection";
  /** destaca a carta como parte do deck atual */
  inDeck?: boolean;
  onClick?: () => void;
}

/**
 * Card layout from Humberto's reference: equipment art on top, family
 * symbol in the center over the rarity-colored medallion (gold =
 * legendary), name, effects, cost bottom-left (mana, or HP% for
 * corrupted) and rounds bottom-right. Family sets the card background.
 */
export default function Card({ card, disabled, variant, inDeck, onClick }: CardProps) {
  const corrupted = card.family === "corrupted";
  return (
    <div
      className={[
        styles.container,
        styles[`family_${card.family}`],
        disabled ? styles.disabled : "",
        variant === "collection" ? styles.collection : "",
        inDeck ? styles.inDeck : "",
      ].join(" ")}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      aria-label={`${card.name} — ${FAMILY_LABELS[card.family]}, ${RARITY_LABELS[card.rarity]}, ${SLOT_LABELS[card.slot]}`}
      title={`${FAMILY_LABELS[card.family]} · ${RARITY_LABELS[card.rarity]} · ${SLOT_LABELS[card.slot]}${card.twoHanded ? " · duas mãos" : ""}${card.reactive ? " · reação" : ""}`}
    >
      <div className={styles.art}>
        <img
          src={`/assets/cards/${card.art}.jpg`}
          alt=""
          loading="lazy"
          draggable={false}
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
        <span className={styles.artFallback}>
          <FamilyIcon family={card.family} size={52} />
        </span>
      </div>

      <div className={`${styles.medallion} ${styles[`rarity_${card.rarity}`]}`}>
        <FamilyIcon family={card.family} size={19} />
      </div>

      <div className={styles.name}>{card.name}</div>
      <div className={styles.familyLine}>
        {FAMILY_LABELS[card.family]}
        {card.reactive ? " · reação" : ""}
      </div>
      <div className={styles.description}>{card.description}</div>

      <div className={styles.corners}>
        <span
          className={`${styles.cost} ${corrupted ? styles.hpCost : styles.manaCost}`}
          title={corrupted ? "Custo em HP do parceiro" : "Custo de mana"}
        >
          {corrupted ? `${card.hpCostPercent}%` : card.manaCost}
        </span>
        <span className={styles.rounds} title="Quantidade de rounds">
          <HourglassIcon size={12} /> {card.durationTurns}
        </span>
      </div>

      {inDeck && (
        <div className={styles.inDeckOverlay}>
          <span className={styles.inDeckBadge}>✓ DECK</span>
        </div>
      )}
    </div>
  );
}
