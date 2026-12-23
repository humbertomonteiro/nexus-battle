import styles from "./card.module.css";
import { FamilyIcon, HourglassIcon, ReactionIcon } from "../../ui/icons";
import type { NexianCard } from "../../core/types/CardsTypes";
import { FAMILY_LABELS, RARITY_LABELS, SLOT_LABELS } from "../../ui/labels";

interface CardProps {
  card: NexianCard;
  disabled?: boolean;
  /** "collection" — zoom in place (sem translateY), para grids com scroll */
  variant?: "collection" | "hand" | "plain";
  /** destaca a carta como parte do deck atual */
  inDeck?: boolean;
  onClick?: () => void;
}

/**
 * One blank frame asset per rarity, filled by code (Humberto, 23/12):
 * card-frame-<rarity>.webp already carries the spiky dark border, the
 * illustration window (≥50% of the card), the type orb integrated into
 * the nameplate ALREADY PAINTED in the rarity color (four assets, only
 * the orb changes), the nameplate, the effects panel and the corner
 * orbs painted in the asset (blue mana left, brown rounds right --
 * code only puts the number on top; corrupted pays HP% over the blue
 * orb). The interior is neutral texture, so the muted family tint
 * colors the card from inside via CSS. The type symbol identifies the
 * family (no family line). Degrades gracefully without the asset.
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
        disabled ? styles.disabled : "",
        variant === "collection" ? styles.collection : variant === "hand" ? styles.hand : variant === "plain" ? styles.plain : "",
        inDeck ? styles.inDeck : "",
      ].join(" ")}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      aria-label={`${card.name} — ${FAMILY_LABELS[card.family]}, ${RARITY_LABELS[card.rarity]}, ${SLOT_LABELS[card.slot]}${card.reactive ? ", carta de reação" : ""}`}
    >
      {/* muted family tint inside the card, behind the frame texture */}
      <div className={`${styles.innerTint} ${styles[`family_${card.family}`]}`} />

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

      {/* the rarity frame asset over everything (orbs painted in it) */}
      <img
        className={styles.frame}
        src={`/assets/cards/frame/card-frame-${card.rarity}.webp`}
        alt=""
        draggable={false}
        onError={hideOnError}
      />

      {/* type symbol over the rarity orb */}
      <div className={`${styles.orbSymbol} ${styles[`rarityText_${card.rarity}`]}`}>
        <FamilyIcon family={card.family} size={20} />
      </div>

      <div className={styles.name}>{card.name}</div>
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

      {card.reactive && (
        <div
          className={styles.reactiveBadge}
          title="Carta de reação — pode ser usada no turno do oponente"
          aria-label="Carta de reação"
          role="img"
        >
          <ReactionIcon size={20} />
        </div>
      )}
      {inDeck && (
        <div className={styles.inDeckOverlay}>
          <span className={styles.inDeckBadge}>✓ DECK</span>
        </div>
      )}
    </div>
  );
}
