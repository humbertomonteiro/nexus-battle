import { useMemo, useState } from "react";
import Card from "../../../../components/Card";
import type {
  CardFamily,
  CardRarity,
  NexianCard,
} from "../../../../core/types/CardsTypes";
import { FAMILY_ORDER } from "../../../../data/NexianCards";
import { FAMILY_LABELS, RARITY_LABELS } from "../../../../ui/labels";
import { FamilyIcon, ScrollIcon } from "../../../../ui/icons";
import styles from "./CardsPanel.module.css";

interface Props {
  cards: NexianCard[];
  pendingDeck: NexianCard[];
  onToggle: (card: NexianCard) => void;
}

const RARITY_ORDER: CardRarity[] = ["common", "rare", "legendary", "corrupted"];

/** Collection grouped by family, then rarity, with simple filters. */
export default function CardCollection({ cards, pendingDeck, onToggle }: Props) {
  const [familyFilter, setFamilyFilter] = useState<CardFamily | "all">("all");
  const [rarityFilter, setRarityFilter] = useState<CardRarity | "all">("all");

  const unique = useMemo(() => {
    const byName = new Map<string, { card: NexianCard; copies: number }>();
    for (const card of cards) {
      const entry = byName.get(card.name);
      if (entry) entry.copies += 1;
      else byName.set(card.name, { card, copies: 1 });
    }
    return [...byName.values()];
  }, [cards]);

  const visible = unique.filter(
    ({ card }) =>
      (familyFilter === "all" || card.family === familyFilter) &&
      (rarityFilter === "all" || card.rarity === rarityFilter)
  );

  return (
    <div className={styles.collectionWrapper}>
      <h3 className={styles.sectionTitle}>
        <ScrollIcon size={16} /> COLEÇÃO ({cards.length})
      </h3>
      <div className={styles.filters} role="group" aria-label="Filtrar por tipo">
        <button
          className={familyFilter === "all" ? styles.filterActive : styles.filterBtn}
          onClick={() => setFamilyFilter("all")}
        >
          Todas
        </button>
        {FAMILY_ORDER.map((family) => (
          <button
            key={family}
            className={familyFilter === family ? styles.filterActive : styles.filterBtn}
            onClick={() => setFamilyFilter(family)}
            title={FAMILY_LABELS[family]}
          >
            <FamilyIcon family={family} size={15} /> {FAMILY_LABELS[family]}
          </button>
        ))}
      </div>
      <div className={styles.filters} role="group" aria-label="Filtrar por raridade">
        <button
          className={rarityFilter === "all" ? styles.filterActive : styles.filterBtn}
          onClick={() => setRarityFilter("all")}
        >
          Todas as raridades
        </button>
        {RARITY_ORDER.map((rarity) => (
          <button
            key={rarity}
            className={rarityFilter === rarity ? styles.filterActive : styles.filterBtn}
            onClick={() => setRarityFilter(rarity)}
          >
            <span className={`${styles.rarityDot} ${styles[`dot_${rarity}`]}`} />
            {RARITY_LABELS[rarity]}
          </button>
        ))}
      </div>
      <div className={styles.scrollArea}>
        {FAMILY_ORDER.map((family) => {
          const inFamily = visible.filter(({ card }) => card.family === family);
          if (inFamily.length === 0) return null;
          return (
            <section key={family} className={styles.familySection}>
              <h4 className={styles.familyTitle}>
                <FamilyIcon family={family} size={16} />
                {FAMILY_LABELS[family]} ({inFamily.length})
              </h4>
              {RARITY_ORDER.map((rarity) => {
                const group = inFamily
                  .filter(({ card }) => card.rarity === rarity)
                  .sort((a, b) => a.card.manaCost - b.card.manaCost);
                if (group.length === 0) return null;
                return (
                  <div key={rarity}>
                    <div className={styles.rarityTitle}>
                      <span className={`${styles.rarityDot} ${styles[`dot_${rarity}`]}`} />
                      {RARITY_LABELS[rarity]}
                    </div>
                    <div className={styles.grid}>
                      {group.map(({ card, copies }) => {
                        const inDeckCount = pendingDeck.filter(
                          (c) => c.name === card.name
                        ).length;
                        return (
                          <div key={card.name} className={styles.collectionItem}>
                            <Card
                              card={card}
                              variant="collection"
                              inDeck={inDeckCount > 0}
                              onClick={() => onToggle(card)}
                            />
                            {(copies > 1 || inDeckCount > 0) && (
                              <span className={styles.copiesBadge}>
                                {inDeckCount}/{copies} no deck
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
        {visible.length === 0 && (
          <p className={styles.emptyMsg}>
            {cards.length === 0
              ? "Nenhuma carta adquirida ainda."
              : "Nenhuma carta nesse filtro."}
          </p>
        )}
      </div>
    </div>
  );
}
