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
 * One blank frame asset, filled by code (Humberto, 23/12): the gothic
 * frame (card-frame.webp) already carries the illustration window
 * (≥50% of the card), the type orb integrated into the nameplate, the
 * nameplate, the effects panel and the two corner orbs (cost left,
 * rounds right) drawn at minimum size. Real transparency in the art
 * window, the orb center and the corner orbs lets code fill behind the
 * frame: equipment illustration, rarity-colored background behind the
 * type symbol, mana/HP and rounds discs. Name and effects are text
 * over the asset. Every layer degrades gracefully without the asset.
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
      {/* illustration behind the frame window (≥50% of the card) */}
      <div className={styles.art}>
        <span className={styles.artFallback}>
          <FamilyIcon family={card.family} size={54} />
        </span>
        <img
          src={artSrc}
          alt=""
          loading="lazy"
          draggable={false}
          onError={hideOnError}
        />
      </div>

      {/* rarity background showing through the transparent orb center */}
      <div className={`${styles.orbDisc} ${styles[`rarity_${card.rarity}`]}`} />
      {/* cost / rounds discs showing through the corner orbs */}
      <div className={`${styles.costDisc} ${corrupted ? styles.hpDisc : styles.manaDisc}`} />
      <div className={styles.roundsDisc} />

      {/* the single blank frame asset over everything */}
      <img
        className={styles.frame}
        src="/assets/cards/frame/card-frame.webp"
        alt=""
        draggable={false}
        onError={hideOnError}
      />

      {/* type symbol over the rarity orb */}
      <div className={`${styles.orbSymbol} ${styles[`rarityText_${card.rarity}`]}`}>
        <FamilyIcon family={card.family} size={20} />
      </div>

      <div className={styles.name}>{card.name}</div>
      <div className={styles.familyLine}>
        {FAMILY_LABELS[card.family]}
        {card.reactive ? " · reação" : ""}
      </div>
      {/* duration already lives in the rounds orb — drop the suffix */}
      <div className={styles.description}>
        {card.description.replace(/,? por \d+ rounds\.?$/i, ".")}
      </div>

      <div
        className={`${styles.cost} ${corrupted ? styles.hpCost : ""}`}
        title={corrupted ? "Custo em HP do parceiro" : "Custo de mana"}
      >
        {corrupted ? `${card.hpCostPercent}%` : card.manaCost}
      </div>
      <div className={styles.rounds} title="Quantidade de rounds">
        <HourglassIcon size={11} />
        {card.durationTurns}
      </div>

      {card.reactive && <div className={styles.reactiveBadge}>REAÇÃO</div>}
      {inDeck && (
        <div className={styles.inDeckOverlay}>
          <span className={styles.inDeckBadge}>✓ DECK</span>
        </div>
      )}
    </div>
  );
}
