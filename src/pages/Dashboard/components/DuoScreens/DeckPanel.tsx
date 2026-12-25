import { useMemo, useState } from "react";
import {
  MAX_DECK_CARDS,
  type Player,
  type PlayerProps,
} from "../../../../core/entities/Player";
import {
  isCorruptedCard,
  type CardRarity,
  type NexianCard,
} from "../../../../core/types/CardsTypes";
import { CARD_TYPE_ORDER } from "../../../../data/NexianCards";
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
import ManaOrb from "../../../../ui/ManaOrb";
import { cardTypeLabel, RARITY_LABELS } from "../../../../ui/labels";
import {
  CardTypeIcon,
  DismantleIcon,
  MinusIcon,
  PlusIcon,
} from "../../../../ui/icons";
import styles from "./DeckPanel.module.css";

/**
 * Deck building in the alchemist screen (Humberto, 25/12):
 * three decks -- starter plus two of the player's -- edited
 * here without undoing the others, active deck switched here
 * or on the player page. With the development key every card
 * can be tested in a deck.
 *
 * Refinement (25/12, annotated screenshot): compact deck
 * selector up top (Usar only on the selected deck), deck list
 * as small plates with the mana sphere from the card, shared
 * GameButton types everywhere, and dismantle as an icon-only
 * third button under each grid card, behind a confirm notice
 * with a "?" explaining what dismantling is. Long explanation
 * lives behind the title HelpTip; only a brief subtitle shows.
 *
 * Filters (25/12): finding cards was hard with search alone,
 * so a filter button beside the search opens the shared
 * CardFilterPopup (type, armor subclass, rarity, mana cost,
 * sort); filters stay off screen until it opens.
 */
export default function DeckPanel({
  player,
  createPlayer,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}) {
  const decks = player.decks;
  const [editingId, setEditingId] = useState(player.activeDeckId);
  const editing = decks.find((d) => d.id === editingId) ?? decks[0];
  const [pending, setPending] = useState<NexianCard[]>(() =>
    editing ? [...editing.resolved] : []
  );
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<CardFilters>(() =>
    defaultCardFilters("cost")
  );
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState(false);
  const [preview, setPreview] = useState<NexianCard | null>(null);
  const [dismantling, setDismantling] = useState<NexianCard | null>(null);

  const available = useMemo(() => {
    const byName = new Map<string, NexianCard>();
    for (const card of player.effectiveCards) {
      if (!byName.has(card.name)) byName.set(card.name, card);
    }
    const normalize = (text: string) =>
      text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const term = normalize(search.trim());
    const rarityOrder: CardRarity[] = ["common", "rare", "legendary", "corrupted"];
    const byCost = (a: NexianCard, b: NexianCard) =>
      a.manaCost - b.manaCost || a.name.localeCompare(b.name);
    return [...byName.values()]
      .filter(
        (card) =>
          (term === "" || normalize(card.name).includes(term)) &&
          (filters.type === "all" || card.cardType === filters.type) &&
          (filters.subclass === "all" ||
            card.armorSubclass === filters.subclass) &&
          (filters.rarity === "all" || card.rarity === filters.rarity) &&
          (filters.cost === "all" ||
            (filters.cost === "4+"
              ? card.manaCost >= 4
              : card.manaCost === filters.cost))
      )
      .sort((a, b) => {
        // Owned cards first; DEV-only test cards after them.
        const devGroup = Number(!!a.devOnly) - Number(!!b.devOnly);
        if (devGroup !== 0) return devGroup;
        switch (filters.sort) {
          case "type":
            return (
              CARD_TYPE_ORDER.indexOf(a.cardType) -
                CARD_TYPE_ORDER.indexOf(b.cardType) ||
              rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity) ||
              byCost(a, b)
            );
          case "rarity":
            return (
              rarityOrder.indexOf(b.rarity) - rarityOrder.indexOf(a.rarity) ||
              byCost(a, b)
            );
          case "name":
            return a.name.localeCompare(b.name);
          default:
            return byCost(a, b);
        }
      });
  }, [player, search, filters]);

  const grouped = useMemo(() => {
    const byName = new Map<string, { card: NexianCard; count: number }>();
    for (const card of pending) {
      const entry = byName.get(card.name);
      if (entry) entry.count += 1;
      else byName.set(card.name, { card, count: 1 });
    }
    return [...byName.values()].sort(
      (a, b) => a.card.manaCost - b.card.manaCost || a.card.name.localeCompare(b.card.name)
    );
  }, [pending]);


  if (!editing) return null;

  const inPending = (name: string) =>
    pending.filter((c) => c.name === name).length;
  const dirty =
    pending.map((c) => c.name).sort().join("|") !==
    [...editing.cards].sort().join("|");

  /** Spare copies that may dismantle: beyond the last copy, any
   * saved deck and the deck being edited right now. */
  const spareCount = (card: NexianCard) => {
    if (card.devOnly) return 0;
    const owned = player.cardsAcquired.filter((c) => c.name === card.name).length;
    const inSavedDecks = Math.max(
      0,
      ...player.decks.map(
        (deck) => deck.cards.filter((name) => name === card.name).length
      )
    );
    return owned - Math.max(1, inSavedDecks, inPending(card.name));
  };

  const selectDeck = (deckId: string) => {
    const deck = decks.find((d) => d.id === deckId);
    if (!deck) return;
    setEditingId(deckId);
    setPending([...deck.resolved]);
    setSaved(false);
    setNotice("");
  };

  const addOne = (card: NexianCard) => {
    if (inPending(card.name) >= player.usableCopies(card.name)) {
      setNotice(`Você só tem ${player.usableCopies(card.name)} cópia(s) de ${card.name}.`);
      return;
    }
    if (pending.length >= MAX_DECK_CARDS) {
      setNotice(`Deck cheio (${MAX_DECK_CARDS}/${MAX_DECK_CARDS}). Remova uma carta para adicionar outra.`);
      return;
    }
    setSaved(false);
    setNotice("");
    setPending((prev) => [...prev, card]);
  };

  const removeOne = (card: NexianCard) => {
    setSaved(false);
    setNotice("");
    setPending((prev) => {
      const index = prev.map((c) => c.name).lastIndexOf(card.name);
      return index === -1 ? prev : prev.filter((_, i) => i !== index);
    });
  };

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

  const save = () => {
    try {
      player.updateDeck(editing.id, pending);
      createPlayer(player.toProps());
      setSaved(true);
      setNotice(`${editing.name} salvo com ${pending.length} carta(s).`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Deck inválido.");
    }
  };

  const activate = (deckId: string) => {
    if (!player.setActiveDeck(deckId)) return;
    createPlayer(player.toProps());
    const deck = decks.find((d) => d.id === deckId);
    setNotice(`${deck?.name ?? "Deck"} agora é o deck de batalha.`);
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.headRow}>
        <h3 className={styles.title}>Montagem de Deck</h3>
        <HelpTip label="Como funciona a montagem de deck">
          Três decks: o iniciante e dois seus. Edite um sem desfazer o
          outro. Toque num deck para editar; o botão Usar aparece só no
          deck selecionado e faz dele o deck de batalha. Ponha e tire
          cards com + e −, e salve para valer.
          {player.devAllCards
            ? " A chave DEV está ligada: todos os cards liberados para teste."
            : ""}
        </HelpTip>
      </div>
      <p className={styles.note}>
        Três decks · edite sem desfazer o outro
        {player.devAllCards ? " · DEV ligado" : ""}
      </p>

      <div className={styles.deckTabs} role="group" aria-label="Seus decks">
        {decks.map((deck) => {
          const selected = deck.id === editing.id;
          const isActive = deck.id === player.activeDeckId;
          return (
            <div
              key={deck.id}
              className={`${styles.deckTab} ${selected ? styles.deckTabActive : ""}`}
            >
              <button
                type="button"
                className={styles.deckTabMain}
                onClick={() => selectDeck(deck.id)}
                aria-pressed={selected}
              >
                <span className={styles.deckTabName}>{deck.name}</span>
                <span className={styles.deckTabMeta}>
                  {selected ? pending.length : deck.cards.length}/{MAX_DECK_CARDS}
                  {isActive && !selected ? " · em batalha" : ""}
                </span>
              </button>
              {selected &&
                (isActive ? (
                  <span className={styles.activeBadge}>Em batalha</span>
                ) : (
                  <GameButton
                    variant="primary"
                    small
                    onClick={() => activate(deck.id)}
                    aria-label={`Usar ${deck.name} em batalha`}
                  >
                    Usar
                  </GameButton>
                ))}
            </div>
          );
        })}
      </div>

      <div className={styles.body}>
        <div className={styles.available}>
          <div className={styles.searchRow}>
            <input
              className={styles.search}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar card…"
              aria-label="Buscar card para o deck"
            />
            <CardFilterPopup
              filters={filters}
              onChange={setFilters}
              defaultSort="cost"
            />
          </div>
          <div className={styles.gridScroll}>
            <div className={styles.grid}>
              {available.map((card) => {
                const count = inPending(card.name);
                const usable = player.usableCopies(card.name);
                const spare = spareCount(card);
                return (
                  <div key={card.name} className={styles.item}>
                    <div className={styles.cardSlot}>
                      <Card card={card} variant="plain" inDeck={count > 0} onClick={() => setPreview(card)} />
                    </div>
                    <span className={styles.badge}>
                      {count}/{usable} no deck{card.devOnly ? " · DEV" : ""}
                    </span>
                    <div className={styles.itemActions}>
                      <GameButton
                        variant="icon"
                        onClick={() => removeOne(card)}
                        disabled={count === 0}
                        aria-label={`Tirar ${card.name} do deck`}
                      >
                        <MinusIcon size={16} />
                      </GameButton>
                      <GameButton
                        variant="icon"
                        onClick={() => addOne(card)}
                        disabled={count >= usable || pending.length >= MAX_DECK_CARDS}
                        aria-label={`Pôr ${card.name} no deck`}
                      >
                        <PlusIcon size={16} />
                      </GameButton>
                      <GameButton
                        variant="icon"
                        onClick={() => setDismantling(card)}
                        disabled={spare <= 0}
                        aria-label={`Desmontar uma cópia sobrando de ${card.name}`}
                        title="Desmontar cópia sobrando"
                      >
                        <DismantleIcon size={16} />
                      </GameButton>
                    </div>
                  </div>
                );
              })}
            </div>
            {available.length === 0 && (
              <p className={styles.emptyMsg}>
                Nenhum card encontrado. Limpe a busca ou troque o filtro.
              </p>
            )}
          </div>
        </div>

        <aside className={styles.deckListWrap} aria-label={editing.name}>
          <h4 className={styles.deckListTitle}>
            {editing.name} ({pending.length}/{MAX_DECK_CARDS})
          </h4>
          <div
            className={styles.meter}
            role="progressbar"
            aria-valuenow={pending.length}
            aria-valuemin={0}
            aria-valuemax={MAX_DECK_CARDS}
            aria-label={`Deck com ${pending.length} de ${MAX_DECK_CARDS} cartas`}
          >
            <span style={{ width: `${(pending.length / MAX_DECK_CARDS) * 100}%` }} />
          </div>
          <p className={styles.deckMsg}>
            {pending.length === 0
              ? "Vazio — ponha com o +."
              : pending.length === MAX_DECK_CARDS
                ? "Completo."
                : `Faltam ${MAX_DECK_CARDS - pending.length}.`}
            {dirty && !saved ? " Salve para valer." : ""}
          </p>
          <div className={styles.deckList}>
            {grouped.map(({ card, count }) => (
              <div key={card.name} className={styles.deckItem}>
                <button
                  type="button"
                  className={styles.deckItemMain}
                  onClick={() => setPreview(card)}
                  aria-label={`Ver ${card.name} ampliada`}
                >
                  <span className={styles.deckItemIcon}>
                    <CardTypeIcon card={card} size={17} />
                  </span>
                  <span className={styles.deckItemName}>
                    {card.name}
                    {count > 1 ? ` ×${count}` : ""}
                  </span>
                  <ManaOrb
                    manaCost={card.manaCost}
                    hpCostPercent={isCorruptedCard(card) ? card.hpCostPercent : undefined}
                  />
                </button>
                <GameButton
                  variant="icon"
                  small
                  onClick={() => addOne(card)}
                  disabled={
                    count >= player.usableCopies(card.name) ||
                    pending.length >= MAX_DECK_CARDS
                  }
                  aria-label={`Pôr outra cópia de ${card.name} no deck`}
                >
                  <PlusIcon size={14} />
                </GameButton>
                <GameButton
                  variant="icon"
                  small
                  onClick={() => removeOne(card)}
                  aria-label={`Remover uma cópia de ${card.name} do deck`}
                >
                  <MinusIcon size={14} />
                </GameButton>
              </div>
            ))}
          </div>
          <GameButton
            variant="gold"
            className={styles.saveButton}
            onClick={save}
            disabled={saved || !dirty}
          >
            {saved ? "✓ DECK SALVO!" : dirty ? "SALVAR DECK" : "DECK SALVO"}
          </GameButton>
        </aside>
      </div>

      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}

      {dismantling && (
        <DismantleConfirm
          cardName={dismantling.name}
          onCancel={() => setDismantling(null)}
          onConfirm={confirmDismantle}
        />
      )}

      {preview && (
        <CardZoom
          card={preview}
          heading={preview.name}
          meta={`${cardTypeLabel(preview)} · ${RARITY_LABELS[preview.rarity]}${preview.devOnly ? " · DEV" : ""}`}
          effects={forgeEffectLines(preview)}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  );
}
