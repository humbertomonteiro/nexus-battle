import {
  RELIC_RARITY_LABELS,
  RELIC_TYPE_LABELS,
  relicDefById,
  relicEffectText,
  relicGrade,
  type OwnedRelic,
} from "../core/services/Relics";
import GradeBadge from "./GradeBadge";
import { CrownIcon, RarityIcon, RelicTypeIcon } from "./icons";
import styles from "./RelicDisc.module.css";

/**
 * Relíquia redonda compartilhada (Humberto, 28/12): a mesma
 * aparência do selecionador do Fundir vale no alquimista e
 * no inventário -- ícone do objeto em disco redondo na cor
 * dark da raridade, raridade no canto superior esquerdo e
 * grau no selo circular meio dentro / meio fora do canto
 * superior direito. Relíquia é objeto, nunca
 * card; imagem sem fundo quando houver arte.
 */

export function RelicCornerBadges({
  relic,
  raritySize = 18,
  small = false,
  shape = "rect",
}: {
  relic: OwnedRelic;
  raritySize?: number;
  small?: boolean;
  /** Círculo principal/anexo/sacrifício ou box do selecionador. */
  shape?: "rect" | "circle";
}) {
  return (
    <>
      <span
        className={`${styles.cornerRarity} ${small ? styles.cornerSmall : ""}`}
        aria-label={`Raridade ${RELIC_RARITY_LABELS[relic.rarity]}`}
      >
        <RarityIcon rarity={relic.rarity} size={raritySize} />
      </span>
      <GradeBadge
        grade={relicGrade(relic)}
        size={small ? "sm" : "md"}
        shape={shape}
      />
    </>
  );
}

/** Disco redondo com o ícone da relíquia na cor da raridade. */
export function RelicDisc({
  relic,
  size = "pick",
}: {
  relic: OwnedRelic;
  size?: "pick" | "main" | "small" | "created";
}) {
  const def = relicDefById(relic.defId)!;
  const iconSize =
    size === "created" ? 72 : size === "main" ? 58 : size === "small" ? 34 : 40;
  return (
    <span
      className={`${styles.disc} ${styles[`disc-${size}`]} ${styles[`rarity-${relic.rarity}`]}`}
    >
      <RelicTypeIcon type={def.type} size={iconSize} />
    </span>
  );
}

/**
 * Peça do selecionador de relíquias (Fundir/alquimista) e do
 * inventário: disco redondo, nome, tipo/família/raridade e o
 * efeito da cópia. Com onClick vira botão de escolha.
 */
export function RelicPick({
  relic,
  label,
  selected = false,
  badge,
  meta,
  onClick,
}: {
  relic: OwnedRelic;
  label?: string;
  selected?: boolean;
  /** Selo no canto inferior direito (✓, ×N, 50%...). */
  badge?: string;
  /** Linha extra curta (equipada, anexada...). */
  meta?: string;
  onClick?: () => void;
}) {
  const def = relicDefById(relic.defId)!;
  const body = (
    <>
      <RelicCornerBadges relic={relic} />
      <RelicDisc relic={relic} />
      <span className={styles.pickText}>
        <strong>
          {def.name}
          {relic.rarity === "legacy" && <CrownIcon size={13} />}
        </strong>
        <small>
          {RELIC_TYPE_LABELS[def.type]} · {def.variant} ·{" "}
          {RELIC_RARITY_LABELS[relic.rarity]}
          {relic.devOnly ? " · DEV" : ""}
          {meta ? ` · ${meta}` : ""}
        </small>
        <small>{relicEffectText(relic)}</small>
      </span>
      {(selected || badge) && (
        <span className={styles.pickBadge}>{badge ?? "✓"}</span>
      )}
    </>
  );
  const className = `${styles.pick} ${styles[`pick-${relic.rarity}`]} ${
    selected ? styles.pickActive : ""
  }`;
  if (!onClick) {
    return (
      <div className={className} aria-label={label}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      aria-pressed={selected}
      onClick={onClick}
    >
      {body}
    </button>
  );
}
