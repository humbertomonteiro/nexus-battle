import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type {
  ArmorSubclass,
  CardRarity,
  CardType,
  NexianCard,
} from "../core/types/CardsTypes";
import {
  ARMOR_SUBCLASS_ORDER,
  CARD_TYPE_ORDER,
} from "../data/NexianCards";
import GameButton from "./GameButton";
import { CardTypeIcon, FilterIcon } from "./icons";
import { ARMOR_SUBCLASS_LABELS, TYPE_LABELS } from "./labels";
import styles from "./CardFilterPopup.module.css";

/**
 * Card filters behind a button beside the search (Humberto,
 * 25/12): "só ficou difícil os filtros no deck. Pode ter um
 * botão de filtro do lado da busca para abrir um pop up de
 * filtros." Filters stay off screen until the popup opens;
 * the button carries a badge with how many are active. Shared
 * by deck building, the inventory library and the forge
 * ("usa o componente de filtro no forjar também", 25/12):
 * one standard, matching/sorting helpers included.
 */

export type CardPossession = "all" | "owned" | "missing";
export type CardSortMode = "type" | "cost" | "rarity" | "name";
/** Mana cost filter: exact 1-3, "4+" for four or more. */
export type CardCostFilter = "all" | 1 | 2 | 3 | "4+";

export interface CardFilters {
  type: CardType | "all";
  subclass: ArmorSubclass | "all";
  rarity: CardRarity | "all";
  possession: CardPossession;
  cost: CardCostFilter;
  sort: CardSortMode;
}

export const defaultCardFilters = (sort: CardSortMode): CardFilters => ({
  type: "all",
  subclass: "all",
  rarity: "all",
  possession: "all",
  cost: "all",
  sort,
});

const RARITY_ORDER: CardRarity[] = ["common", "rare", "legendary", "corrupted"];
const RARITY_CHIP_LABELS: Record<CardRarity, string> = {
  common: "Comum",
  rare: "Rara",
  legendary: "Lendária",
  corrupted: "Biológica",
};

const normalizeSearch = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Search + type/subclass/rarity/cost match. Possession stays
 * with the library, the only screen that knows copies. */
export function matchesCardFilters(
  card: NexianCard,
  filters: CardFilters,
  search: string
): boolean {
  const term = normalizeSearch(search.trim());
  return (
    (term === "" || normalizeSearch(card.name).includes(term)) &&
    (filters.type === "all" || card.cardType === filters.type) &&
    (filters.subclass === "all" ||
      card.armorSubclass === filters.subclass) &&
    (filters.rarity === "all" || card.rarity === filters.rarity) &&
    (filters.cost === "all" ||
      (filters.cost === "4+"
        ? card.manaCost >= 4
        : card.manaCost === filters.cost))
  );
}

/** Shared card ordering for every filterable list. */
export function compareCardsBySort(
  sort: CardSortMode
): (a: NexianCard, b: NexianCard) => number {
  const byCost = (a: NexianCard, b: NexianCard) =>
    a.manaCost - b.manaCost || a.name.localeCompare(b.name);
  switch (sort) {
    case "type":
      return (a, b) =>
        CARD_TYPE_ORDER.indexOf(a.cardType) -
          CARD_TYPE_ORDER.indexOf(b.cardType) ||
        RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity) ||
        byCost(a, b);
    case "rarity":
      return (a, b) =>
        RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity) ||
        byCost(a, b);
    case "name":
      return (a, b) => a.name.localeCompare(b.name);
    default:
      return byCost;
  }
}

function activeCount(
  filters: CardFilters,
  defaultSort: CardSortMode,
  showCost = true
): number {
  return (
    Number(filters.type !== "all") +
    Number(filters.subclass !== "all") +
    Number(filters.rarity !== "all") +
    Number(filters.possession !== "all") +
    Number(showCost && filters.cost !== "all") +
    Number(filters.sort !== defaultSort)
  );
}

function ChipGroup<T extends string | number>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { id: T; label: ReactNode }[];
  value: T;
  onPick: (id: T) => void;
}) {
  return (
    <section className={styles.group}>
      <p className={styles.groupLabel}>{label}</p>
      <div className={styles.chips} role="group" aria-label={`Filtrar por ${label.toLowerCase()}`}>
        {options.map((option) => (
          <button
            key={String(option.id)}
            type="button"
            className={value === option.id ? styles.chipActive : styles.chip}
            onClick={() => onPick(option.id)}
            aria-pressed={value === option.id}
          >
            {option.label}
          </button>
        ))}
      </div>
    </section>
  );
}

export default function CardFilterPopup({
  filters,
  onChange,
  defaultSort,
  showPossession = false,
  showCost = true,
}: {
  filters: CardFilters;
  onChange: (filters: CardFilters) => void;
  /** Sort the screen starts with; changing it counts as active. */
  defaultSort: CardSortMode;
  /** Library only: deck building lists usable cards already. */
  showPossession?: boolean;
  /** Build sem mana (aprimorar): sem grupo nem ordenação por custo. */
  showCost?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const active = activeCount(filters, defaultSort, showCost);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const patch = (partial: Partial<CardFilters>) =>
    onChange({ ...filters, ...partial });

  return (
    <>
      <GameButton
        variant="ghost"
        className={styles.filterButton}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          active > 0
            ? `Abrir filtros, ${active} ativo${active > 1 ? "s" : ""}`
            : "Abrir filtros"
        }
      >
        <FilterIcon size={16} />
        <span className={styles.buttonLabel}>Filtros</span>
        {active > 0 && <span className={styles.badge}>{active}</span>}
      </GameButton>

      {open &&
        createPortal(
        <div className={styles.backdrop} onClick={() => setOpen(false)}>
          <div
            className={styles.box}
            role="dialog"
            aria-modal="true"
            aria-label="Filtros de cards"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.head}>
              <h3 className={styles.title}>
                <FilterIcon size={16} /> Filtros
              </h3>
              <button
                type="button"
                className={styles.close}
                onClick={() => setOpen(false)}
                aria-label="Fechar filtros"
              >
                ✕
              </button>
            </div>

            <div className={styles.groups}>
              {showPossession && (
                <ChipGroup<CardPossession>
                  label="Posse"
                  value={filters.possession}
                  onPick={(possession) => patch({ possession })}
                  options={[
                    { id: "all", label: "Todos" },
                    { id: "owned", label: "Obtidos" },
                    { id: "missing", label: "Não obtidos" },
                  ]}
                />
              )}
              <ChipGroup<CardType | "all">
                label="Tipo"
                value={filters.type}
                onPick={(type) =>
                  patch({
                    type,
                    subclass: type === "armor" ? filters.subclass : "all",
                  })
                }
                options={[
                  { id: "all", label: "Todos" },
                  ...CARD_TYPE_ORDER.map((cardType) => ({
                    id: cardType,
                    label: (
                      <>
                        <CardTypeIcon cardType={cardType} size={14} />{" "}
                        {TYPE_LABELS[cardType]}
                      </>
                    ),
                  })),
                ]}
              />
              <ChipGroup<ArmorSubclass | "all">
                label="Subclasse da armadura"
                value={filters.subclass}
                onPick={(subclass) =>
                  patch({
                    subclass,
                    type: subclass === "all" ? filters.type : "armor",
                  })
                }
                options={[
                  { id: "all", label: "Todas" },
                  ...ARMOR_SUBCLASS_ORDER.map((subclass) => ({
                    id: subclass,
                    label: ARMOR_SUBCLASS_LABELS[subclass],
                  })),
                ]}
              />
              <ChipGroup<CardRarity | "all">
                label="Raridade"
                value={filters.rarity}
                onPick={(rarity) => patch({ rarity })}
                options={[
                  { id: "all", label: "Todas" },
                  ...RARITY_ORDER.map((rarity) => ({
                    id: rarity,
                    label: RARITY_CHIP_LABELS[rarity],
                  })),
                ]}
              />
              {showCost && (
              <ChipGroup<CardCostFilter>
                label="Custo de mana"
                value={filters.cost}
                onPick={(cost) => patch({ cost })}
                options={[
                  { id: "all", label: "Todos" },
                  { id: 1, label: "1" },
                  { id: 2, label: "2" },
                  { id: 3, label: "3" },
                  { id: "4+", label: "4+" },
                ]}
              />
              )}
              <ChipGroup<CardSortMode>
                label="Ordenar"
                value={filters.sort}
                onPick={(sort) => patch({ sort })}
                options={[
                  { id: "type", label: "Por tipo" },
                  ...(showCost
                    ? [{ id: "cost" as CardSortMode, label: "Por custo" }]
                    : []),
                  { id: "rarity", label: "Por raridade" },
                  { id: "name", label: "Por nome" },
                ]}
              />
            </div>

            <div className={styles.actions}>
              <GameButton
                variant="ghost"
                onClick={() => onChange(defaultCardFilters(defaultSort))}
                disabled={active === 0}
              >
                Limpar filtros
              </GameButton>
              <GameButton variant="primary" onClick={() => setOpen(false)}>
                Pronto
              </GameButton>
            </div>
          </div>
        </div>,
        document.body
        )}
    </>
  );
}
