import styles from "./card.module.css";
import type { NexianCard } from "../../core/types/CardsTypes";

const TYPE_META: Record<string, { icon: string; gradient: string }> = {
  damage:    { icon: "💥", gradient: "linear-gradient(160deg, #3a0000 0%, #150000 100%)" },
  heal:      { icon: "💚", gradient: "linear-gradient(160deg, #002600 0%, #000e00 100%)" },
  equipment: { icon: "⚔️", gradient: "linear-gradient(160deg, #261800 0%, #0e0800 100%)" },
};

const RARITY_LABEL: Record<string, string> = {
  common: "COMUM", rare: "RARA", legendary: "ÉPICA",
};

const ELEMENT_ICON: Record<string, string> = {
  fire: "🔥", water: "💧", earth: "⛰️", air: "🌪️",
  light: "🌟", shadow: "🌑", electric: "⚡", forest: "🌿",
  metal: "⚙️", ice: "❄️", any: "✨",
};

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
  const meta = TYPE_META[card.type] ?? TYPE_META.equipment;
  const elemIcon = ELEMENT_ICON[(card as any).element ?? "any"] ?? "✨";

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
          {RARITY_LABEL[card.rarity] ?? card.rarity.toUpperCase()}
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

      {/* Element footer */}
      <div className={styles.cardFooter}>
        <span className={styles.elementIcon}>{elemIcon}</span>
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
