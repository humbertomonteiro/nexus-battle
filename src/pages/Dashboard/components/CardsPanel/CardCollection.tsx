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
  deckFull: boolean;
  onAdd: (card: NexianCard) => void;
  onRemove: (card: NexianCard) => void;
  onPreview: (card: NexianCard) => void;
}

const RARITY_ORDER: CardRarity[] = ["common", "rare", "legendary", "corrupted"];
type SortMode = "family" | "cost" | "rarity" | "name";

const normalize = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Collection grid (23/12): big readable cards, search by name, family
 * and rarity filters, sorting, tap card to see it big, explicit
 * add/remove buttons with copies in deck vs owned.
 */
export default function CardCollection({
  cards,
  pendingDeck,
  deckFull,
  onAdd,
  onRemove,
  onPreview,
}: Props) {
  const [familyFilter, setFamilyFilter] = useState<CardFamily | "all">("all");
  const [rarityFilter, setRarityFilter] = useState<CardRarity | "all">("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("family");

  const unique = useMemo(() => {
    const byName = new Map<string, { card: NexianCard; copies: number }>();
    for (const card of cards) {
      const entry = byName.get(card.name);
      if (entry) entry.copies += 1;
      else byName.set(card.name, { card, copies: 1 });
    }
    return [...byName.values()];
  }, [cards]);

  const visible = useMemo(() => {
    const term = normalize(search.trim());
    const filtered = unique.filter(
      ({ card }) =>
        (familyFilter === "all" || card.family === familyFilter) &&
        (rarityFilter === "all" || card.rarity === rarityFilter) &&
        (term === "" || normalize(card.name).includes(term))
    );
    const byCost = (a: NexianCard, b: NexianCard) =>
      a.manaCost - b.manaCost || a.name.localeCompare(b.name);
    switch (sort) {
      case "cost":
        return filtered.sort((a, b) => byCost(a.card, b.card));
      case "rarity":
        return filtered.sort(
          (a, b) =>
            RARITY_ORDER.indexOf(b.card.rarity) -
              RARITY_ORDER.indexOf(a.card.rarity) || byCost(a.card, b.card)
        );
      case "name":
        return filtered.sort((a, b) => a.card.name.localeCompare(b.card.name));
      default:
        return filtered.sort(
          (a, b) =>
            FAMILY_ORDER.indexOf(a.card.family) -
              FAMILY_ORDER.indexOf(b.card.family) ||
            RARITY_ORDER.indexOf(a.card.rarity) -
              RARITY_ORDER.indexOf(b.card.rarity) ||
            byCost(a.card, b.card)
        );
    }
  }, [unique, familyFilter, rarityFilter, search, sort]);

  return (
    <div className={styles.collectionWrapper}>
      <h3 className={styles.sectionTitle}>
        <ScrollIcon size={16} /> SUA COLEÇÃO ({cards.length} cartas)
      </h3>
      <p className={styles.hint}>
        Toque numa carta para ver grande. Use + para pôr no deck e − para tirar.
      </p>

      <div className={styles.toolbar}>
        <input
          className={styles.searchInput}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar carta pelo nome…"
          aria-label="Buscar carta pelo nome"
        />
        <label className={styles.sortLabel}>
          Ordenar
          <select
            className={styles.sortSelect}
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            aria-label="Ordenar cartas"
          >
            <option value="family">Por tipo</option>
            <option value="cost">Por custo</option>
            <option value="rarity">Por raridade</option>
            <option value="name">Por nome</option>
          </select>
        </label>
      </div>

      <div className={styles.filters} role="group" aria-label="Filtrar por tipo">
        <button
          className={familyFilter === "all" ? styles.filterActive : styles.filterBtn}
          onClick={() => setFamilyFilter("all")}
        >
          Todos os tipos
        </button>
        {FAMILY_ORDER.map((family) => (
          <button
            key={family}
            className={familyFilter === family ? styles.filterActive : styles.filterBtn}
            onClick={() => setFamilyFilter(family)}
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
        <div className={styles.grid}>
          {visible.map(({ card, copies }) => {
            const inDeckCount = pendingDeck.filter(
              (c) => c.name === card.name
            ).length;
            const allInDeck = inDeckCount >= copies;
            return (
              <div key={card.name} className={styles.collectionItem}>
                <Card
                  card={card}
                  variant="plain"
                  inDeck={inDeckCount > 0}
                  onClick={() => onPreview(card)}
                />
                <span className={styles.copiesBadge}>
                  {inDeckCount}/{copies} no deck
                </span>
                <div className={styles.itemActions}>
                  <button
                    className={styles.removeBtn}
                    onClick={() => onRemove(card)}
                    disabled={inDeckCount === 0}
                    aria-label={`Tirar ${card.name} do deck`}
                  >
                    − Tirar
                  </button>
                  <button
                    className={styles.addBtn}
                    onClick={() => onAdd(card)}
                    disabled={allInDeck || deckFull}
                    aria-label={`Pôr ${card.name} no deck`}
                    title={
                      allInDeck
                        ? "Todas as suas cópias já estão no deck"
                        : deckFull
                          ? "Deck cheio"
                          : undefined
                    }
                  >
                    + Pôr
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {visible.length === 0 && (
          <p className={styles.emptyMsg}>
            {cards.length === 0
              ? "Nenhuma carta adquirida ainda. Vença batalhas de treino para ganhar cartas."
              : "Nenhuma carta encontrada. Limpe a busca ou troque o filtro."}
          </p>
        )}
      </div>
    </div>
  );
}
