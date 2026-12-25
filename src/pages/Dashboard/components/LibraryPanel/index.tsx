import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  isCorruptedCard,
  type ArmorSubclass,
  type CardRarity,
  type CardType,
  type NexianCard,
} from "../../../../core/types/CardsTypes";
import {
  ALL_CARDS,
  ARMOR_SUBCLASS_ORDER,
  CARD_TYPE_ORDER,
} from "../../../../data/NexianCards";
import { forgeEffectLines } from "../../../../core/services/Forge";
import { materialById } from "../../../../core/services/Economy";
import Card from "../../../../components/Card";
import {
  ARMOR_SUBCLASS_LABELS,
  cardTypeLabel,
  RARITY_LABELS,
  SLOT_LABELS,
  TYPE_LABELS,
} from "../../../../ui/labels";
import { CardTypeIcon, MaterialIcon, ScrollIcon } from "../../../../ui/icons";
import styles from "./LibraryPanel.module.css";

/**
 * Library (Humberto, 25/12): every card to look at, filters in
 * the right menu, silhouette for a card not obtained yet. Deck
 * building moved to the alchemist; here is consultation (plus
 * dismantling a spare duplicate beside the card itself). The
 * development key unlocks every card for testing.
 */

interface Props {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  filterHost?: HTMLElement | null;
  /** Filters embedded in the inventory right menu: no own box. */
  embeddedFilters?: boolean;
}

type Possession = "all" | "owned" | "missing";
type SortMode = "type" | "cost" | "rarity" | "name";
const RARITY_ORDER: CardRarity[] = ["common", "rare", "legendary", "corrupted"];
const normalize = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function LibraryPanel({ player, createPlayer, filterHost, embeddedFilters }: Props) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<CardType | "all">("all");
  const [subclassFilter, setSubclassFilter] = useState<ArmorSubclass | "all">("all");
  const [rarityFilter, setRarityFilter] = useState<CardRarity | "all">("all");
  const [possession, setPossession] = useState<Possession>("all");
  const [sort, setSort] = useState<SortMode>("type");
  const [preview, setPreview] = useState<NexianCard | null>(null);
  const [notice, setNotice] = useState("");
  const [forgedWarning, setForgedWarning] = useState("");

  const entries = useMemo(() => {
    const effective = new Map<string, NexianCard>();
    for (const card of player.effectiveCards) {
      if (!effective.has(card.name)) effective.set(card.name, card);
    }
    return ALL_CARDS.map((base) => {
      const copies = player.cardsAcquired.filter((c) => c.name === base.name).length;
      const card = effective.get(base.name) ?? base;
      return { card, copies, owned: copies > 0, devOnly: card.devOnly === true };
    });
  }, [player]);

  const visible = useMemo(() => {
    const term = normalize(search.trim());
    const filtered = entries.filter(
      ({ card, owned, devOnly }) =>
        (typeFilter === "all" || card.cardType === typeFilter) &&
        (subclassFilter === "all" || card.armorSubclass === subclassFilter) &&
        (rarityFilter === "all" || card.rarity === rarityFilter) &&
        (possession === "all" ||
          (possession === "owned" ? owned || devOnly : !owned && !devOnly)) &&
        (term === "" || normalize(card.name).includes(term))
    );
    const byCost = (a: NexianCard, b: NexianCard) =>
      a.manaCost - b.manaCost || a.name.localeCompare(b.name);
    return [...filtered].sort((a, b) => {
      switch (sort) {
        case "cost":
          return byCost(a.card, b.card);
        case "rarity":
          return (
            RARITY_ORDER.indexOf(b.card.rarity) -
              RARITY_ORDER.indexOf(a.card.rarity) || byCost(a.card, b.card)
          );
        case "name":
          return a.card.name.localeCompare(b.card.name);
        default:
          return (
            CARD_TYPE_ORDER.indexOf(a.card.cardType) -
              CARD_TYPE_ORDER.indexOf(b.card.cardType) ||
            RARITY_ORDER.indexOf(a.card.rarity) -
              RARITY_ORDER.indexOf(b.card.rarity) ||
            byCost(a.card, b.card)
          );
      }
    });
  }, [entries, search, typeFilter, subclassFilter, rarityFilter, possession, sort]);

  const spareCount = (name: string) => {
    const copies = player.cardsAcquired.filter((c) => c.name === name).length;
    const inDecks = Math.max(
      0,
      ...player.decks.map(
        (deck) => deck.cards.filter((cardName) => cardName === name).length
      )
    );
    return copies - Math.max(1, inDecks);
  };

  const dismantle = (card: NexianCard) => {
    const forgePercent = player.cardForge[card.name]?.percent ?? 0;
    if (forgePercent > 0 && forgedWarning !== card.name) {
      setForgedWarning(card.name);
      setNotice(
        `${card.name} tem forja ${forgePercent}%: desmontar devolve só o material base, sem o custo da forja. Toque de novo para confirmar.`
      );
      return;
    }
    setForgedWarning("");
    const gained = player.dismantleDuplicate(card.name);
    if (!gained) {
      setNotice(`Sem cópia sobrando de ${card.name} para desmontar.`);
      return;
    }
    createPlayer(player.toProps());
    setNotice(
      `${card.name} desmontada: +${gained.quantity} ${materialById(gained.materialId)?.name ?? gained.materialId}.`
    );
  };

  const toggleDev = () => {
    player.setDevAllCards(!player.devAllCards);
    createPlayer(player.toProps());
    setNotice(
      player.devAllCards
        ? "Chave de desenvolvimento ligada: todos os cards liberados para teste."
        : "Chave de desenvolvimento desligada: só os cards obtidos aparecem."
    );
  };

  const ownedKinds = entries.filter((e) => e.owned).length;

  const filters = (
    <nav className={embeddedFilters ? styles.filterMenuEmbedded : styles.filterMenu} aria-label="Filtros da biblioteca">
      <h2 className={styles.menuTitle}>
        <ScrollIcon size={18} /> BIBLIOTECA
      </h2>
      <p className={styles.menuSummary}>
        {ownedKinds} de {ALL_CARDS.length} cards obtidos
        {player.devAllCards ? " · DEV ligado" : ""}
      </p>
      <input
        className={styles.searchInput}
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar carta pelo nome…"
        aria-label="Buscar carta pelo nome"
      />
      <p className={styles.filterLabel}>Posse</p>
      <div className={styles.chips} role="group" aria-label="Filtrar por posse">
        {(
          [
            ["all", "Todos"],
            ["owned", "Obtidos"],
            ["missing", "Não obtidos"],
          ] as [Possession, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={possession === id ? styles.chipActive : styles.chip}
            onClick={() => setPossession(id)}
            aria-pressed={possession === id}
          >
            {label}
          </button>
        ))}
      </div>
      <p className={styles.filterLabel}>Tipo</p>
      <div className={styles.chips} role="group" aria-label="Filtrar por tipo">
        <button
          type="button"
          className={typeFilter === "all" ? styles.chipActive : styles.chip}
          onClick={() => setTypeFilter("all")}
        >
          Todos
        </button>
        {CARD_TYPE_ORDER.map((cardType) => (
          <button
            key={cardType}
            type="button"
            className={typeFilter === cardType ? styles.chipActive : styles.chip}
            onClick={() => setTypeFilter(cardType)}
          >
            <CardTypeIcon cardType={cardType} size={14} /> {TYPE_LABELS[cardType]}
          </button>
        ))}
      </div>
      <p className={styles.filterLabel}>Subclasse da armadura</p>
      <div className={styles.chips} role="group" aria-label="Filtrar por subclasse">
        <button
          type="button"
          className={subclassFilter === "all" ? styles.chipActive : styles.chip}
          onClick={() => setSubclassFilter("all")}
        >
          Todas
        </button>
        {ARMOR_SUBCLASS_ORDER.map((subclass) => (
          <button
            key={subclass}
            type="button"
            className={subclassFilter === subclass ? styles.chipActive : styles.chip}
            onClick={() => {
              setSubclassFilter(subclass);
              setTypeFilter("armor");
            }}
          >
            {ARMOR_SUBCLASS_LABELS[subclass]}
          </button>
        ))}
      </div>
      <p className={styles.filterLabel}>Raridade</p>
      <div className={styles.chips} role="group" aria-label="Filtrar por raridade">
        <button
          type="button"
          className={rarityFilter === "all" ? styles.chipActive : styles.chip}
          onClick={() => setRarityFilter("all")}
        >
          Todas
        </button>
        {RARITY_ORDER.map((rarity) => (
          <button
            key={rarity}
            type="button"
            className={rarityFilter === rarity ? styles.chipActive : styles.chip}
            onClick={() => setRarityFilter(rarity)}
          >
            {RARITY_LABELS[rarity]}
          </button>
        ))}
      </div>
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
      <button
        type="button"
        className={`${styles.devToggle} ${player.devAllCards ? styles.devToggleOn : ""}`}
        onClick={toggleDev}
        aria-pressed={player.devAllCards}
      >
        Desenvolvimento: cards e saldos {player.devAllCards ? "ligado" : "desligado"}
      </button>
    </nav>
  );

  return (
    <div className={styles.panel}>
      {filterHost ? createPortal(filters, filterHost) : filters}
      <div className={styles.content}>
        <h3 className={styles.sectionTitle}>
          <ScrollIcon size={16} /> TODOS OS CARDS ({visible.length})
        </h3>
        <p className={styles.hint}>
          Toque num card para ver grande e ler o efeito. Montar deck é na
          tela do Alquimista; aqui é consulta
          {player.devAllCards ? " — com a chave DEV, tudo liberado para teste" : ""}.
        </p>
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}
        <div className={styles.scrollArea}>
          <div className={styles.grid}>
            {visible.map(({ card, copies, owned, devOnly }) => {
              const silhouette = !owned && !devOnly;
              const spare = owned ? spareCount(card.name) : 0;
              return (
                <div key={card.name} className={styles.item}>
                  <div className={silhouette ? styles.silhouette : styles.cardSlot}>
                    <Card
                      card={card}
                      variant="plain"
                      silhouette={silhouette}
                      onClick={() =>
                        silhouette
                          ? setNotice(
                              "Card ainda não obtido. Vença batalhas para descobrir — ou ligue a chave de desenvolvimento."
                            )
                          : setPreview(card)
                      }
                    />
                    {silhouette && (
                      <span className={styles.silhouetteLabel}>Não obtido</span>
                    )}
                  </div>
                  <span className={styles.badge}>
                    {silhouette
                      ? `${cardTypeLabel(card)} · ${RARITY_LABELS[card.rarity]}`
                      : devOnly
                        ? "DEV · liberado para teste"
                        : `${copies} cópia(s)${spare > 0 ? ` · ${spare} sobrando` : ""}`}
                  </span>
                  {spare > 0 && (
                    <button
                      type="button"
                      className={styles.dismantleBtn}
                      onClick={() => dismantle(card)}
                      aria-label={`Desmontar 1 cópia duplicada de ${card.name}`}
                      title="Desmontar cópia duplicada (vira material)"
                    >
                      <MaterialIcon size={18} /> Desmontar
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {visible.length === 0 && (
            <p className={styles.emptyMsg}>
              Nenhum card encontrado. Limpe a busca ou troque o filtro.
            </p>
          )}
        </div>
      </div>

      {preview &&
        createPortal(
          <div
            className={styles.previewBackdrop}
            role="dialog"
            aria-modal="true"
            aria-label={`Carta ${preview.name}`}
            onClick={() => setPreview(null)}
          >
            <div className={styles.previewBox} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={styles.previewClose}
                onClick={() => setPreview(null)}
                aria-label="Fechar carta ampliada"
              >
                ✕
              </button>
              <div className={styles.previewCardWrap}>
                <Card card={preview} variant="detail" />
              </div>
              <div className={styles.previewInfo}>
                <h3 className={styles.previewName}>{preview.name}</h3>
                <p className={styles.previewMeta}>
                  {cardTypeLabel(preview)} · {RARITY_LABELS[preview.rarity]} ·{" "}
                  {SLOT_LABELS[preview.slot]}
                  {preview.twoHanded ? " · duas mãos" : ""}
                  {preview.devOnly ? " · DEV" : ""}
                </p>
                <ul className={styles.previewEffects}>
                  {forgeEffectLines(preview).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <p className={styles.previewMeta}>
                  {isCorruptedCard(preview)
                    ? "Versão corrompida: paga HP em vez de mana e não se destrói."
                    : "Materializado pelo alquimista no parceiro."}
                </p>
                {spareCount(preview.name) > 0 && (
                  <button
                    type="button"
                    className={styles.dismantleBtn}
                    onClick={() => dismantle(preview)}
                    aria-label={`Desmontar 1 cópia duplicada de ${preview.name}`}
                  >
                    <MaterialIcon size={18} /> Desmontar duplicada
                  </button>
                )}
                {notice && (
                  <p className={styles.notice} role="alert">
                    {notice}
                  </p>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
