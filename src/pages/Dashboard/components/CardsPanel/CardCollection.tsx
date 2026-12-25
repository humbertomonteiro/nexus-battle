import { useMemo, useState } from "react";
import Card from "../../../../components/Card";
import type {
  ArmorSubclass,
  CardRarity,
  CardType,
  NexianCard,
} from "../../../../core/types/CardsTypes";
import {
  ARMOR_SUBCLASS_ORDER,
  CARD_TYPE_ORDER,
} from "../../../../data/NexianCards";
import {
  ARMOR_SUBCLASS_LABELS,
  RARITY_LABELS,
  TYPE_LABELS,
} from "../../../../ui/labels";
import {
  CardTypeIcon,
  FilterIcon,
  MaterialIcon,
  MinusIcon,
  PlusIcon,
  ScrollIcon,
} from "../../../../ui/icons";
import styles from "./CardsPanel.module.css";

interface Props {
  cards: NexianCard[];
  pendingDeck: NexianCard[];
  deckFull: boolean;
  onAdd: (card: NexianCard) => void;
  onRemove: (card: NexianCard) => void;
  onPreview: (card: NexianCard) => void;
  spareCount: (name: string) => number;
  onDismantle: (card: NexianCard) => void;
}

const RARITY_ORDER: CardRarity[] = ["common", "rare", "legendary", "corrupted"];
type SortMode = "type" | "cost" | "rarity" | "name";

const normalize = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/**
 * Collection grid (23/12; Fase 1 types): big readable cards, search
 * by name, filters by the three types (weapon/shield/armor), armor
 * subclass and rarity, sorting, tap card to see it big, explicit
 * add/remove buttons with copies in deck vs owned.
 */
export default function CardCollection({
  cards,
  pendingDeck,
  deckFull,
  onAdd,
  onRemove,
  onPreview,
  spareCount,
  onDismantle,
}: Props) {
  const [typeFilter, setTypeFilter] = useState<CardType | "all">("all");
  const [subclassFilter, setSubclassFilter] = useState<ArmorSubclass | "all">(
    "all"
  );
  const [rarityFilter, setRarityFilter] = useState<CardRarity | "all">("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("type");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeFilters =
    (typeFilter !== "all" ? 1 : 0) +
    (subclassFilter !== "all" ? 1 : 0) +
    (rarityFilter !== "all" ? 1 : 0);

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
        (typeFilter === "all" || card.cardType === typeFilter) &&
        (subclassFilter === "all" || card.armorSubclass === subclassFilter) &&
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
            CARD_TYPE_ORDER.indexOf(a.card.cardType) -
              CARD_TYPE_ORDER.indexOf(b.card.cardType) ||
            (a.card.armorSubclass
              ? ARMOR_SUBCLASS_ORDER.indexOf(a.card.armorSubclass)
              : -1) -
              (b.card.armorSubclass
                ? ARMOR_SUBCLASS_ORDER.indexOf(b.card.armorSubclass)
                : -1) ||
            RARITY_ORDER.indexOf(a.card.rarity) -
              RARITY_ORDER.indexOf(b.card.rarity) ||
            byCost(a.card, b.card)
        );
    }
  }, [unique, typeFilter, subclassFilter, rarityFilter, search, sort]);

  return (
    <div className={styles.collectionWrapper}>
      <h3 className={styles.sectionTitle}>
        <ScrollIcon size={16} /> SUA COLEÇÃO ({cards.length} cartas)
      </h3>
      <p className={styles.hint}>
        Toque numa carta para ver grande. O + põe no deck, o − tira. Cópia sobrando desmonta e vira material — a última e as do deck nunca desmontam.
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
        <button
          className={styles.filterIconBtn}
          onClick={() => setFiltersOpen(true)}
          aria-label={
            activeFilters > 0
              ? `Filtros (${activeFilters} ativo${activeFilters > 1 ? "s" : ""})`
              : "Filtros"
          }
          title="Filtros"
        >
          <FilterIcon size={20} />
          {activeFilters > 0 && (
            <span className={styles.filterBadge}>{activeFilters}</span>
          )}
        </button>
        <label className={styles.sortLabel}>
          Ordenar
          <select
            className={styles.sortSelect}
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            aria-label="Ordenar cartas"
          >
            <option value="type">Por tipo</option>
            <option value="cost">Por custo</option>
            <option value="rarity">Por raridade</option>
            <option value="name">Por nome</option>
          </select>
        </label>
      </div>

      {filtersOpen && (
        <div
          className={styles.filterBackdrop}
          onClick={() => setFiltersOpen(false)}
        >
          <div
            className={styles.filterPopup}
            role="dialog"
            aria-modal="true"
            aria-label="Filtros da coleção"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.filterPopupHead}>
              <span className={styles.filterPopupTitle}>
                <FilterIcon size={16} /> Filtros
              </span>
              <button
                className={styles.filterClose}
                onClick={() => setFiltersOpen(false)}
                aria-label="Fechar filtros"
              >
                ✕
              </button>
            </div>
            <p className={styles.filterGroupLabel}>Tipo</p>
            <div className={styles.filters} role="group" aria-label="Filtrar por tipo">
              <button
                className={typeFilter === "all" ? styles.filterActive : styles.filterBtn}
                onClick={() => setTypeFilter("all")}
              >
                Todos
              </button>
              {CARD_TYPE_ORDER.map((cardType) => (
                <button
                  key={cardType}
                  className={typeFilter === cardType ? styles.filterActive : styles.filterBtn}
                  onClick={() => setTypeFilter(cardType)}
                >
                  <CardTypeIcon cardType={cardType} size={15} /> {TYPE_LABELS[cardType]}
                </button>
              ))}
            </div>
            <p className={styles.filterGroupLabel}>Subclasse da armadura</p>
            <div
              className={styles.filters}
              role="group"
              aria-label="Filtrar por subclasse da armadura"
            >
              <button
                className={subclassFilter === "all" ? styles.filterActive : styles.filterBtn}
                onClick={() => setSubclassFilter("all")}
              >
                Todas
              </button>
              {ARMOR_SUBCLASS_ORDER.map((subclass) => (
                <button
                  key={subclass}
                  className={subclassFilter === subclass ? styles.filterActive : styles.filterBtn}
                  onClick={() => {
                    setSubclassFilter(subclass);
                    setTypeFilter("armor");
                  }}
                >
                  <CardTypeIcon cardType="armor" armorSubclass={subclass} size={15} />{" "}
                  {ARMOR_SUBCLASS_LABELS[subclass]}
                </button>
              ))}
            </div>
            <p className={styles.filterGroupLabel}>Raridade</p>
            <div className={styles.filters} role="group" aria-label="Filtrar por raridade">
              <button
                className={rarityFilter === "all" ? styles.filterActive : styles.filterBtn}
                onClick={() => setRarityFilter("all")}
              >
                Todas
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
            <div className={styles.filterPopupActions}>
              <button
                className={styles.filterClear}
                onClick={() => {
                  setTypeFilter("all");
                  setSubclassFilter("all");
                  setRarityFilter("all");
                }}
              >
                Limpar
              </button>
              <button
                className={styles.filterApply}
                onClick={() => setFiltersOpen(false)}
              >
                Ver cartas
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={styles.scrollArea}>
        <div className={styles.grid}>
          {visible.map(({ card, copies }) => {
            const inDeckCount = pendingDeck.filter(
              (c) => c.name === card.name
            ).length;
            const allInDeck = inDeckCount >= copies;
            const spare = spareCount(card.name);
            return (
              <div key={card.name} className={styles.collectionItem}>
                <div className={styles.cardSlot}>
                  <Card
                    card={card}
                    variant="plain"
                    inDeck={inDeckCount > 0}
                    onClick={() => onPreview(card)}
                  />
                </div>
                <span className={styles.copiesBadge}>
                  {inDeckCount}/{copies} no deck
                  {spare > 0 ? ` · ${spare} sobrando` : ""}
                </span>
                <div className={styles.itemActions}>
                  <button
                    className={styles.removeBtn}
                    onClick={() => onRemove(card)}
                    disabled={inDeckCount === 0}
                    aria-label={`Tirar ${card.name} do deck`}
                    title="Tirar do deck"
                  >
                    <MinusIcon size={20} />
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
                    <PlusIcon size={20} />
                  </button>
                  {spare > 0 && (
                    <button
                      className={styles.dismantleBtn}
                      onClick={() => onDismantle(card)}
                      aria-label={`Desmontar 1 cópia duplicada de ${card.name}`}
                      title="Desmontar cópia duplicada (vira material)"
                    >
                      <MaterialIcon size={20} />
                    </button>
                  )}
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
