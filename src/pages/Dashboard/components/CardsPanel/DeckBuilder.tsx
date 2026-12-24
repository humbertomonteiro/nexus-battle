import { useMemo } from "react";
import {
  isCorruptedCard,
  type NexianCard,
} from "../../../../core/types/CardsTypes";
import { MAX_DECK_CARDS } from "../../../../core/entities/Player";
import styles from "./CardsPanel.module.css";
import { CardTypeIcon, MinusIcon, SwordsIcon } from "../../../../ui/icons";
import {
  ARMOR_SUBCLASS_LABELS,
  cardTypeLabel,
  TYPE_LABELS,
} from "../../../../ui/labels";
import {
  ARMOR_SUBCLASS_ORDER,
  CARD_TYPE_ORDER,
} from "../../../../data/NexianCards";

interface Props {
  deck: NexianCard[];
  saved: boolean;
  dirty: boolean;
  notice: string;
  onRemove: (card: NexianCard) => void;
  onPreview: (card: NexianCard) => void;
  onSave: () => void;
}

/**
 * Deck always visible (23/12): X/14, full/incomplete warning, grouped
 * list with one-tap remove, simple cost curve and type/subclass
 * composition (weapon, shield, armor subclasses).
 */
export default function DeckBuilder({
  deck,
  saved,
  dirty,
  notice,
  onRemove,
  onPreview,
  onSave,
}: Props) {
  const grouped = useMemo(() => {
    const byName = new Map<string, { card: NexianCard; count: number }>();
    for (const card of deck) {
      const entry = byName.get(card.name);
      if (entry) entry.count += 1;
      else byName.set(card.name, { card, count: 1 });
    }
    return [...byName.values()].sort(
      (a, b) => a.card.manaCost - b.card.manaCost || a.card.name.localeCompare(b.card.name)
    );
  }, [deck]);

  const curve = useMemo(() => {
    const buckets = [1, 2, 3, 4, 5, 6, 7].map((cost) => ({
      label: cost === 7 ? "7+" : String(cost),
      count: deck.filter(
        (c) => !isCorruptedCard(c) && (cost === 7 ? c.manaCost >= 7 : c.manaCost === cost)
      ).length,
    }));
    const hp = deck.filter(isCorruptedCard).length;
    if (hp > 0) buckets.push({ label: "HP", count: hp });
    return buckets;
  }, [deck]);
  const curveMax = Math.max(1, ...curve.map((b) => b.count));

  const types = CARD_TYPE_ORDER.map((cardType) => ({
    cardType,
    count: deck.filter((c) => c.cardType === cardType).length,
  })).filter((t) => t.count > 0);
  const subclasses = ARMOR_SUBCLASS_ORDER.map((subclass) => ({
    subclass,
    count: deck.filter((c) => c.armorSubclass === subclass).length,
  })).filter((t) => t.count > 0);

  const missing = MAX_DECK_CARDS - deck.length;

  return (
    <div className={styles.deckSection}>
      <h3 className={styles.sectionTitle}>
        <SwordsIcon size={16} /> SEU DECK ({deck.length}/{MAX_DECK_CARDS})
      </h3>

      <div
        className={styles.deckMeter}
        role="progressbar"
        aria-valuenow={deck.length}
        aria-valuemin={0}
        aria-valuemax={MAX_DECK_CARDS}
        aria-label={`Deck com ${deck.length} de ${MAX_DECK_CARDS} cartas`}
      >
        <div
          className={styles.deckMeterFill}
          style={{ width: `${(deck.length / MAX_DECK_CARDS) * 100}%` }}
        />
      </div>
      <p className={missing === 0 ? styles.deckFullMsg : styles.deckMissingMsg}>
        {deck.length === 0
          ? "Deck vazio: ponha cartas da coleção com o botão +."
          : missing === 0
            ? "Deck completo! Pronto para batalhar."
            : `Faltam ${missing} carta(s) para completar o deck.`}
      </p>
      {dirty && !saved && (
        <p className={styles.dirtyMsg}>Você mudou o deck — salve para valer na batalha.</p>
      )}
      {notice && (
        <p className={styles.deckNotice} role="alert">{notice}</p>
      )}

      <div className={styles.deckList}>
        {grouped.map(({ card, count }) => (
          <div key={card.name} className={styles.deckItem}>
            <button
              className={styles.deckItemMain}
              onClick={() => onPreview(card)}
              aria-label={`Ver ${card.name} ampliada`}
            >
              <span className={styles.deckItemIcon} title={cardTypeLabel(card)}>
                <CardTypeIcon card={card} size={18} />
              </span>
              <span className={styles.deckItemName}>
                {card.name}
                {count > 1 ? ` ×${count}` : ""}
              </span>
              <span className={styles.deckItemCost}>
                {isCorruptedCard(card) ? `${card.hpCostPercent}% HP` : `${card.manaCost} mana`}
              </span>
            </button>
            <button
              className={styles.deckItemRemove}
              onClick={() => onRemove(card)}
              aria-label={`Remover uma cópia de ${card.name} do deck`}
              title="Tirar do deck"
            >
              <MinusIcon size={18} />
            </button>
          </div>
        ))}
      </div>

      {deck.length > 0 && (
        <>
          <div className={styles.curve} aria-label="Curva de custo do deck">
            <span className={styles.curveTitle}>Custo das cartas</span>
            <div className={styles.curveBars}>
              {curve.map((bucket) => (
                <div key={bucket.label} className={styles.curveBucket}>
                  <span className={styles.curveCount}>{bucket.count || ""}</span>
                  <div
                    className={styles.curveBar}
                    style={{ height: `${Math.max(8, (bucket.count / curveMax) * 44)}px` }}
                  />
                  <span className={styles.curveLabel}>{bucket.label}</span>
                </div>
              ))}
            </div>
          </div>
          <div className={styles.typeChips} aria-label="Composição do deck por tipo">
            {types.map(({ cardType, count }) => (
              <span key={cardType} className={styles.typeChip}>
                <CardTypeIcon cardType={cardType} size={14} /> {TYPE_LABELS[cardType]}: {count}
              </span>
            ))}
            {subclasses.map(({ subclass, count }) => (
              <span key={subclass} className={styles.typeChip}>
                <CardTypeIcon cardType="armor" armorSubclass={subclass} size={14} />{" "}
                {ARMOR_SUBCLASS_LABELS[subclass]}: {count}
              </span>
            ))}
          </div>
        </>
      )}

      <button
        className={`${styles.saveButton} ${saved ? styles.saveButtonSaved : ""}`}
        onClick={onSave}
        disabled={saved || !dirty}
      >
        {saved ? "✓ DECK SALVO!" : dirty ? "SALVAR DECK" : "DECK SALVO"}
      </button>
    </div>
  );
}
