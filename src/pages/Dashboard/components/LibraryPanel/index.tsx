import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  isCorruptedCard,
  type CardRarity,
  type NexianCard,
} from "../../../../core/types/CardsTypes";
import { ALL_CARDS, CARD_TYPE_ORDER } from "../../../../data/NexianCards";
import { forgeEffectLines } from "../../../../core/services/Forge";
import { materialById } from "../../../../core/services/Economy";
import Card from "../../../../components/Card";
import CardFilterPopup, {
  defaultCardFilters,
  type CardFilters,
} from "../../../../ui/CardFilterPopup";
import CardZoom from "../../../../ui/CardZoom";
import DismantleConfirm from "../../../../ui/DismantleConfirm";
import GameButton from "../../../../ui/GameButton";
import HelpTip from "../../../../ui/HelpTip";
import {
  cardTypeLabel,
  RARITY_LABELS,
  SLOT_LABELS,
} from "../../../../ui/labels";
import { DismantleIcon, ScrollIcon } from "../../../../ui/icons";
import styles from "./LibraryPanel.module.css";

/**
 * Library (Humberto, 25/12): every card to look at, filters in
 * the right menu, silhouette for a card not obtained yet. Deck
 * building moved to the alchemist; here is consultation (plus
 * dismantling a spare duplicate beside the card itself, icon-only
 * with the same confirm notice as deck building). The
 * development key unlocks every card for testing.
 *
 * Filters (25/12): same popup as deck building -- filter
 * button beside the search, filters off screen until it
 * opens, instead of overflowing the right menu.
 */

interface Props {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  filterHost?: HTMLElement | null;
  /** Filters embedded in the inventory right menu: no own box. */
  embeddedFilters?: boolean;
}

const RARITY_ORDER: CardRarity[] = ["common", "rare", "legendary", "corrupted"];
const normalize = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function LibraryPanel({ player, createPlayer, filterHost, embeddedFilters }: Props) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<CardFilters>(() =>
    defaultCardFilters("type")
  );
  const [preview, setPreview] = useState<NexianCard | null>(null);
  const [notice, setNotice] = useState("");
  const [dismantling, setDismantling] = useState<NexianCard | null>(null);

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
        (filters.type === "all" || card.cardType === filters.type) &&
        (filters.subclass === "all" ||
          card.armorSubclass === filters.subclass) &&
        (filters.rarity === "all" || card.rarity === filters.rarity) &&
        (filters.cost === "all" ||
          (filters.cost === "4+"
            ? card.manaCost >= 4
            : card.manaCost === filters.cost)) &&
        (filters.possession === "all" ||
          (filters.possession === "owned"
            ? owned || devOnly
            : !owned && !devOnly)) &&
        (term === "" || normalize(card.name).includes(term))
    );
    const byCost = (a: NexianCard, b: NexianCard) =>
      a.manaCost - b.manaCost || a.name.localeCompare(b.name);
    return [...filtered].sort((a, b) => {
      switch (filters.sort) {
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
  }, [entries, search, filters]);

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

  /** Same as deck building: icon-only button opens the confirm
   * notice with a "?" explaining dismantling. */
  const confirmDismantle = () => {
    if (!dismantling) return;
    const card = dismantling;
    setDismantling(null);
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

  const filterMenu = (
    <nav className={embeddedFilters ? styles.filterMenuEmbedded : styles.filterMenu} aria-label="Filtros da biblioteca">
      <h2 className={styles.menuTitle}>
        <ScrollIcon size={18} /> {embeddedFilters ? "FILTROS" : "BIBLIOTECA"}
      </h2>
      <p className={styles.menuSummary}>
        {ownedKinds}/{ALL_CARDS.length} obtidos
        {player.devAllCards ? " · DEV" : ""}
      </p>
      <div className={styles.searchRow}>
        <input
          className={styles.searchInput}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar carta pelo nome…"
          aria-label="Buscar carta pelo nome"
        />
        <CardFilterPopup
          filters={filters}
          onChange={setFilters}
          defaultSort="type"
          showPossession
        />
      </div>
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
      {filterHost ? createPortal(filterMenu, filterHost) : filterMenu}
      <div className={styles.content}>
        <h3 className={styles.sectionTitle}>
          <ScrollIcon size={16} /> TODOS OS CARDS ({visible.length})
          <HelpTip label="Como funciona a biblioteca">
            Toque num card para ver grande e ler o efeito. Aqui é só
            consulta — montar deck e forjar é na tela do Alquimista.
            Card ainda não obtido aparece em silhueta
            {player.devAllCards
              ? "; com a chave DEV ligada, todos estão liberados para teste"
              : ""}
            . Cópia duplicada sobrando pode ser desmontada aqui mesmo,
            virando material.
          </HelpTip>
        </h3>
        <p className={styles.hint}>Toque para ampliar · consulta</p>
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
                    <GameButton
                      variant="icon"
                      className={styles.dismantleBtn}
                      onClick={() => setDismantling(card)}
                      aria-label={`Desmontar uma cópia sobrando de ${card.name}`}
                      title="Desmontar cópia sobrando"
                    >
                      <DismantleIcon size={16} />
                    </GameButton>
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

      {preview && (
        <CardZoom
          card={preview}
          heading={preview.name}
          meta={`${cardTypeLabel(preview)} · ${RARITY_LABELS[preview.rarity]} · ${SLOT_LABELS[preview.slot]}${preview.twoHanded ? " · duas mãos" : ""}${preview.devOnly ? " · DEV" : ""}`}
          effects={forgeEffectLines(preview)}
          onClose={() => setPreview(null)}
        >
          <p>
            {isCorruptedCard(preview)
              ? "Versão corrompida: paga HP em vez de mana e não se destrói."
              : "Materializado pelo alquimista no parceiro."}
          </p>
          {spareCount(preview.name) > 0 && (
            <GameButton
              variant="icon"
              className={styles.dismantleBtn}
              onClick={() => setDismantling(preview)}
              aria-label={`Desmontar uma cópia sobrando de ${preview.name}`}
              title="Desmontar cópia sobrando"
            >
              <DismantleIcon size={16} />
            </GameButton>
          )}
          {notice && (
            <p className={styles.notice} role="alert">
              {notice}
            </p>
          )}
        </CardZoom>
      )}

      {dismantling && (
        <DismantleConfirm
          cardName={dismantling.name}
          onCancel={() => setDismantling(null)}
          onConfirm={confirmDismantle}
        />
      )}
    </div>
  );
}
