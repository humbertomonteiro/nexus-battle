import styles from "./card.module.css";
import {
  CardTypeIcon,
  HourglassIcon,
  ReactionIcon,
  SkullIcon,
} from "../../ui/icons";
import {
  isCorruptedCard,
  type NexianCard,
} from "../../core/types/CardsTypes";
import { cardTypeLabel, RARITY_LABELS, SLOT_LABELS } from "../../ui/labels";

interface CardProps {
  card: NexianCard;
  disabled?: boolean;
  /** "collection" — zoom in place (sem translateY), para grids com scroll */
  variant?: "collection" | "hand" | "plain" | "detail" | "mini";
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
 * orb). The interior is neutral texture, so the muted type tint
 * colors the card from inside via CSS (weapon red, shield steel
 * blue, armor bronze; a corrupted version gets its own purple and a
 * skull badge). The orb symbol identifies type/subclass (no type
 * line). Degrades gracefully without the asset.
 */
export default function Card({ card, disabled, variant, inDeck, onClick }: CardProps) {
  const corrupted = isCorruptedCard(card);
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
        variant === "collection" ? styles.collection : variant === "hand" ? styles.hand : variant === "detail" ? styles.detail : variant === "mini" ? styles.mini : variant === "plain" ? styles.plain : "",
        inDeck ? styles.inDeck : "",
      ].join(" ")}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      aria-label={`${card.name} — ${cardTypeLabel(card)}, ${RARITY_LABELS[card.rarity]}, ${SLOT_LABELS[card.slot]}${card.reactive ? ", carta de reação" : ""}`}
    >
      {/* muted type tint inside the card, behind the frame texture;
          corrupted version overrides with its specific purple */}
      <div
        className={`${styles.innerTint} ${
          corrupted ? styles.type_corrupted : styles[`type_${card.cardType}`]
        }`}
      />

      {/* illustration behind the frame window (≥50% of the card) */}
      <div className={styles.art}>
        <span className={styles.artFallback}>
          <CardTypeIcon card={card} size={54} />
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
        <CardTypeIcon card={card} size={20} />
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

      {corrupted && (
        <div
          className={styles.corruptedBadge}
          title="Versão corrompida — paga HP em vez de mana e não se destrói"
          aria-label="Versão corrompida"
          role="img"
        >
          <SkullIcon size={20} />
        </div>
      )}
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
      {card.forge && card.forge.level > 0 && (
        <div
          className={styles.forgeBadge}
          title={`Forja ${card.forge.level}/${card.forge.steps}`}
          aria-label={`Forja ${card.forge.level} de ${card.forge.steps}`}
        >
          +{card.forge.level}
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
