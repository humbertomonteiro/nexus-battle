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
 * Card composed from real assets (Humberto, 23/12 — CSS alone did not
 * reach his reference): family texture PNG as the body, equipment
 * illustration on top, gothic frame PNG with real alpha over the edges,
 * rarity medallion (SVG) with the family symbol (SVG) in the center,
 * nameplate SVG behind the name, effects, cost bottom-left (mana, or
 * HP% for corrupted) and rounds bottom-right. Every asset degrades
 * gracefully: texture/frame/art hide on error and the family symbol
 * shows through.
 */
export default function Card({ card, disabled, variant, inDeck, onClick }: CardProps) {
  const corrupted = card.family === "corrupted";
  const artSrc = card.art.includes("/")
    ? `/assets/cards/${card.art}.webp`
    : `/assets/cards/${card.art}.jpg`;
  const hideOnError = (event: React.SyntheticEvent<HTMLImageElement>) => {
    event.currentTarget.style.display = "none";
  };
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
      <img
        className={styles.texture}
        src={`/assets/cards/textures/${card.family}.png`}
        alt=""
        loading="lazy"
        draggable={false}
        onError={hideOnError}
      />

      <div className={styles.art}>
        <span className={styles.artFallback}>
          <FamilyIcon family={card.family} size={52} />
        </span>
        <img
          src={artSrc}
          alt=""
          loading="lazy"
          draggable={false}
          onError={hideOnError}
        />
      </div>

      <div className={`${styles.medallion} ${styles[`rarity_${card.rarity}`]}`}>
        <FamilyIcon family={card.family} size={19} />
      </div>

      <div className={styles.nameplate}>
        <img
          src="/assets/cards/symbols/nameplate.svg"
          alt=""
          draggable={false}
          onError={hideOnError}
        />
        <span className={styles.name}>{card.name}</span>
      </div>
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

      <img
        className={styles.frame}
        src="/assets/cards/frame/gothic-frame.png"
        alt=""
        draggable={false}
        onError={hideOnError}
      />

      {inDeck && (
        <div className={styles.inDeckOverlay}>
          <span className={styles.inDeckBadge}>✓ DECK</span>
        </div>
      )}
    </div>
  );
}
