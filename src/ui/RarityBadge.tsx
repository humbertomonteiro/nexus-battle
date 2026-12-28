import { RarityIcon } from "./icons";
import styles from "./RarityBadge.module.css";

/**
 * Selo de raridade compartilhado (Humberto, 28/12): mesmo
 * desenho do selo de grau -- círculo meio dentro / meio fora
 * do canto -- mas do lado esquerdo, com a gema da raridade na
 * cor dark dela. Grau fica à direita, raridade à esquerda.
 */

export type RelicRarityId = "common" | "rare" | "legendary" | "legacy";

export default function RarityBadge({
  rarity,
  label,
  size = "md",
  shape = "rect",
}: {
  rarity: RelicRarityId;
  label: string;
  size?: "sm" | "md";
  /** rect: canto da placa/box; circle: borda do círculo. */
  shape?: "rect" | "circle";
}) {
  return (
    <span
      className={`${styles.badge} ${styles[`size-${size}`]} ${
        styles[`rarity-${rarity}`]
      } ${styles[`shape-${shape}`]}`}
      data-rarity-badge={rarity}
      role="img"
      aria-label={`Raridade ${label}`}
      title={`Raridade ${label}`}
    >
      <RarityIcon rarity={rarity} size={size === "sm" ? 13 : 16} />
    </span>
  );
}
