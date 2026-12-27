import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import {
  isCorruptedCard,
  type NexianCard,
} from "../../../../core/types/CardsTypes";
import { ALL_CARDS } from "../../../../data/NexianCards";
import { forgeEffectLines } from "../../../../core/services/Forge";
import { materialById } from "../../../../core/services/Economy";
import Card from "../../../../components/Card";
import CardFilterPopup, {
  compareCardsBySort,
  defaultCardFilters,
  matchesCardFilters,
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
import { DeckIcon, DismantleIcon, FilterIcon } from "../../../../ui/icons";
import styles from "./LibraryPanel.module.css";

/**
 * Library (Humberto, 25/12): every card to look at, filters in
 * the right menu, silhouette for a card not obtained yet. Deck
 * building moved to the alchemist; here is consultation (plus
 * dismantling a spare duplicate beside the card itself, icon-only
 * with the same confirm notice as deck building). The
 * development key unlocks every card for testing.
 *
 * Created pieces (26/12) have player-chosen names and do not
 * live in the fixed catalog, so the grid unions the catalog
 * with every obtained non-catalog card, once per name.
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
    const copiesByName = new Map<string, number>();
    for (const card of player.cardsAcquired) {
      copiesByName.set(card.name, (copiesByName.get(card.name) ?? 0) + 1);
    }
    const catalogNames = new Set(ALL_CARDS.map((card) => card.name));
    const bases = [
      ...ALL_CARDS,
      // Forge-created pieces (and any obtained legacy snapshot)
      // are real collection cards even though their names are
      // not in the fixed catalog. One entry per name; copies
      // still count every physical copy for dismantling.
      ...[...effective.values()].filter(
        (card) => !catalogNames.has(card.name) && copiesByName.has(card.name)
      ),
    ];
    return bases.map((base) => {
      const copies = copiesByName.get(base.name) ?? 0;
      const card = effective.get(base.name) ?? base;
      return { card, copies, owned: copies > 0, devOnly: card.devOnly === true };
    });
  }, [player]);

  const visible = useMemo(() => {
    const compare = compareCardsBySort(filters.sort);
    return entries
      .filter(
        ({ card, owned, devOnly }) =>
          matchesCardFilters(card, filters, search) &&
          (filters.possession === "all" ||
            (filters.possession === "owned"
              ? owned || devOnly
              : !owned && !devOnly))
      )
      .sort((a, b) => compare(a.card, b.card));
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
      `${card.name} desmontada: ${gained.materials
          .map(
            (material) =>
              `+${material.quantity} ${materialById(material.materialId)?.name ?? material.materialId}`
          )
          .join(" · ")}.`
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
        {embeddedFilters ? <FilterIcon size={18} /> : <DeckIcon size={18} />} {embeddedFilters ? "FILTROS" : "BIBLIOTECA"}
      </h2>
      <p className={styles.menuSummary}>
        {ownedKinds}/{entries.length} obtidos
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
          <DeckIcon size={16} /> TODOS OS CARDS ({visible.length})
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
              ? "Versão biológica: paga HP em vez de mana e não se destrói."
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
