import styles from "./card.module.css";
import {
  BiologicalIdentityIcon,
  CardTypeIcon,
  HourglassIcon,
  ReactionIcon,
} from "../../ui/icons";
import {
  isCorruptedCard,
  type NexianCard,
} from "../../core/types/CardsTypes";
import { biologicalIdentityOf, biologicalIdentityText, cardTypeLabel, ELEMENT_LABELS, PEOPLE_LABELS, RARITY_LABELS, SLOT_LABELS } from "../../ui/labels";

interface CardProps {
  card: NexianCard;
  disabled?: boolean;
  /** "collection" — zoom in place (sem translateY), para grids com scroll */
  variant?: "collection" | "hand" | "plain" | "detail" | "mini";
  /** destaca a carta como parte do deck atual */
  inDeck?: boolean;
  /** Library silhouette: identity hidden until obtained. */
  silhouette?: boolean;
  ariaLabel?: string;
  onClick?: () => void;
  /** Build (aprimorar/deck): mana é assunto da batalha, some o orbe de custo. */
  hideCost?: boolean;
}

/**
 * One blank frame asset per rarity, filled by code (Humberto, 23/12):
 * card-frame-<rarity>.webp carries the spiky dark border, the
 * illustration window (≥50% of the card), the nameplate and the
 * effects panel. Redesign 27/12: rarity owns the color — the central
 * orb is a CSS disc in the dark rarity band (common gray, rare dark
 * blue, legendary dark purple, biological dark green) with the
 * equipment glyph in bone white, larger, identified by SHAPE (the old
 * type colors were unreadable in battle). Corner orbs are CSS too:
 * blue mana crystal with a light number (biological pays HP% on a
 * dark red disc) and a burnt-yellow duration sphere with a DARK
 * number — never yellow on yellow. The interior tint is black/gray
 * with the rarity hue, not the type. Degrades gracefully without
 * the frame asset.
 */
export default function Card({ card, disabled, variant, inDeck, silhouette, ariaLabel, onClick, hideCost }: CardProps) {
  const corrupted = isCorruptedCard(card);
  const bioIdentity = corrupted ? biologicalIdentityOf(card) : null;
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
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      aria-label={ariaLabel ?? (silhouette ? `Card não obtido — ${cardTypeLabel(card)}, ${RARITY_LABELS[card.rarity]}` : `${card.name} — ${cardTypeLabel(card)}, ${RARITY_LABELS[card.rarity]}, ${SLOT_LABELS[card.slot]}${card.reactive ? ", carta de reação" : ""}${biologicalIdentityText(card) ? `. ${biologicalIdentityText(card)}` : ""}`)}
    >
      {/* black/gray interior tinted by the rarity band (27/12),
          behind the frame texture */}
      <div
        className={`${styles.innerTint} ${styles[`tint_${card.rarity}`]}`}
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

      {/* central rarity orb: dark band disc, bone equipment glyph */}
      <div className={`${styles.orbSymbol} ${styles[`orb_${card.rarity}`]}`}>
        <CardTypeIcon card={card} size={20} />
      </div>

      <div className={styles.name}>{silhouette ? "???" : card.name}</div>
      {/* duration already lives in the rounds orb — drop the suffix */}
      <div className={styles.description}>
        {silhouette
          ? "Venha descobrir em batalha."
          : card.description.replace(/,? por \d+ rounds\.?$/i, ".")}
      </div>

      {hideCost ? (
        <div className={styles.costCover} aria-hidden="true" />
      ) : (
        <div
          className={`${styles.cost} ${corrupted ? styles.hpCost : ""}`}
          title={corrupted ? "Custo em HP do parceiro" : "Custo de mana"}
          data-card-cost=""
        >
          {corrupted ? `${card.hpCostPercent}%` : card.manaCost}
        </div>
      )}
      <div className={styles.rounds} title="Quantidade de rounds">
        <HourglassIcon size={11} />
        {card.durationTurns}
      </div>

      {corrupted && bioIdentity && (
        <div
          className={`${styles.corruptedBadge} ${
            bioIdentity.people && bioIdentity.element ? styles.corruptedBadgeHybrid : ""
          }`}
          title={`Versão biológica${
            bioIdentity.people ? ` · ${PEOPLE_LABELS[bioIdentity.people]}` : ""
          }${
            bioIdentity.element ? ` · ${ELEMENT_LABELS[bioIdentity.element]}` : ""
          } — paga HP em vez de mana e não se destrói`}
          aria-label="Versão biológica"
          data-bio-people={bioIdentity.people ?? undefined}
          data-bio-element={bioIdentity.element ?? undefined}
          role="img"
        >
          {/* Identity, not a skull (Humberto, 27/12): people glyph
              for raça, element glyph for elemento, both when hybrid. */}
          <BiologicalIdentityIcon
            people={bioIdentity.people}
            element={bioIdentity.element}
            kind={bioIdentity.kind}
            size={20}
          />
        </div>
      )}
      {/* Sem símbolo de reação no escudo (Humberto, 30/12): todo
          slot sem arma reage; o escudo só materializa na janela. */}
      {card.reactive && card.cardType !== "shield" && (
        <div
          className={styles.reactiveBadge}
          title="Carta de reação — pode ser usada no turno do oponente"
          aria-label="Carta de reação"
          role="img"
        >
          <ReactionIcon size={20} />
        </div>
      )}
      {card.forge && card.forge.percent > 0 && (
        <div
          className={styles.forgeBadge}
          title={`Forja ${card.forge.percent}%`}
          aria-label={`Forja ${card.forge.percent} por cento`}
        >
          {card.forge.percent}%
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
