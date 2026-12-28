import { useEffect, useMemo, useRef, useState } from "react";
import {
  MAX_DECK_CARDS,
  type Player,
  type PlayerProps,
} from "../../../../core/entities/Player";
import {
  isCorruptedCard,
  type EquipmentSlot,
  type NexianCard,
} from "../../../../core/types/CardsTypes";
import { forgeEffectLines } from "../../../../core/services/Forge";
import { materialById } from "../../../../core/services/Economy";
import Card from "../../../../components/Card";
import {
  CardIconFilters,
  compareCardsBySort,
  defaultCardFilters,
  matchesCardFilters,
  type CardFilters,
} from "../../../../ui/CardFilterPopup";
import CardShowcase, {
  CardExplanation,
  CardHoverPreview,
  CardTapPreview,
  EmptyCardSlot,
} from "../../../../ui/CardShowcase";
import CardZoom from "../../../../ui/CardZoom";
import DecisionPopup from "../../../../ui/DecisionPopup";
import DismantleConfirm from "../../../../ui/DismantleConfirm";
import GameButton from "../../../../ui/GameButton";
import HelpTip from "../../../../ui/HelpTip";
import {
  cardTypeLabel,
  RARITY_LABELS,
  SLOT_LABELS,
} from "../../../../ui/labels";
import {
  DeckIcon,
  DismantleIcon,
  ManaCrystalIcon,
  MinusIcon,
  PlusIcon,
  SlotIcon,
  StatIcon,
} from "../../../../ui/icons";
import styles from "./DeckPanel.module.css";

/**
 * Aba Decks redesenhada (Humberto, 27/12 noite): saem a grade e
 * a lista lateral. Ficam três boxes do mesmo tamanho, um por
 * deck, com quantos cards tem, quantos de cada tipo (ícones
 * dos slots) e quantos de cada custo de mana. Clicar num box
 * abre dois mostradores: embaixo o selecionador de cards
 * (CardShowcase compartilhado, busca + filtros só com ícones),
 * que fica aberto para ir escolhendo; em cima um selecionador
 * com o deck sendo montado em cards de verdade (sem remover
 * em cima; tirar a seleção é no de baixo) e a quantidade de
 * cada tipo com ícones só no de cima. A carta escolhida sobe
 * para ele e o botão Salvar deck fecha os dois. Detalhe do
 * card no hover desktop e no toque mobile (tocar fora fecha;
 * segurar mostra o zoom e soltar fecha), como no Aprimorar.
 * Desmontar cópia sobrando continua
 * no ícone sob o card, atrás do aviso de sempre.
 */

const TYPE_SLOTS: EquipmentSlot[] = [
  "head",
  "chest",
  "arms",
  "legs",
  "rightHand",
  "leftHand",
];

function typeCounts(cards: NexianCard[]): Map<EquipmentSlot, number> {
  const counts = new Map<EquipmentSlot, number>();
  for (const card of cards) {
    const slot: EquipmentSlot =
      card.cardType === "weapon"
        ? "rightHand"
        : card.cardType === "shield"
          ? "leftHand"
          : card.slot;
    counts.set(slot, (counts.get(slot) ?? 0) + 1);
  }
  return counts;
}

function manaCounts(cards: NexianCard[]): { cost: number; count: number }[] {
  const counts = new Map<number, number>();
  for (const card of cards) {
    if (isCorruptedCard(card)) continue;
    counts.set(card.manaCost, (counts.get(card.manaCost) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([cost, count]) => ({ cost, count }));
}

export default function DeckPanel({
  player,
  createPlayer,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}) {
  const decks = player.decks;
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = decks.find((d) => d.id === editingId) ?? null;
  const [pending, setPending] = useState<NexianCard[]>([]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<CardFilters>(() =>
    defaultCardFilters("cost")
  );
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<NexianCard | null>(null);
  const [dismantling, setDismantling] = useState<NexianCard | null>(null);
  const [hover, setHover] = useState<{
    card: NexianCard;
    left: number;
    width: number;
  } | null>(null);
  const [tap, setTap] = useState<NexianCard | null>(null);
  const [hold, setHold] = useState<NexianCard | null>(null);
  const holdTimer = useRef<number | null>(null);
  const holdStart = useRef<{ x: number; y: number } | null>(null);
  const holdFired = useRef(false);

  // Segurar no mobile (Humberto, 27/12): zoom de detalhes
  // enquanto segura; soltou (em qualquer lugar), fechou.
  useEffect(() => {
    if (!hold) return;
    const close = () => setHold(null);
    window.addEventListener("pointerup", close);
    window.addEventListener("pointercancel", close);
    return () => {
      window.removeEventListener("pointerup", close);
      window.removeEventListener("pointercancel", close);
    };
  }, [hold]);

  const cancelHoldTimerKeepStart = () => {
    if (holdTimer.current != null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };
  const cancelHoldTimer = () => {
    if (holdTimer.current != null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    holdStart.current = null;
  };
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const available = useMemo(() => {
    const byName = new Map<string, NexianCard>();
    for (const card of player.effectiveCards) {
      if (!byName.has(card.name)) byName.set(card.name, card);
    }
    const compare = compareCardsBySort(filters.sort);
    return [...byName.values()]
      .filter((card) => matchesCardFilters(card, filters, search))
      .sort((a, b) => {
        // Owned cards first; DEV-only test cards after them.
        const devGroup = Number(!!a.devOnly) - Number(!!b.devOnly);
        return devGroup !== 0 ? devGroup : compare(a, b);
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
      (a, b) =>
        a.card.manaCost - b.card.manaCost ||
        a.card.name.localeCompare(b.card.name)
    );
  }, [pending]);

  const inPending = (name: string) =>
    pending.filter((c) => c.name === name).length;
  const dirty =
    editing != null &&
    pending.map((c) => c.name).sort().join("|") !==
      [...editing.cards].sort().join("|");
  const filterApplied =
    search.trim() !== "" ||
    filters.type !== "all" ||
    filters.subclass !== "all" ||
    filters.rarity !== "all" ||
    filters.biologicalKind !== "all";

  /** Spare copies that may dismantle: beyond the last copy, any
   * saved deck and the deck being edited right now. */
  const spareCount = (card: NexianCard) => {
    if (card.devOnly) return 0;
    const owned = player.cardsAcquired.filter(
      (c) => c.name === card.name
    ).length;
    const inSavedDecks = Math.max(
      0,
      ...player.decks.map(
        (deck) => deck.cards.filter((name) => name === card.name).length
      )
    );
    return owned - Math.max(1, inSavedDecks, inPending(card.name));
  };

  const openDeck = (deckId: string) => {
    const deck = decks.find((d) => d.id === deckId);
    if (!deck) return;
    setEditingId(deckId);
    setPending([...deck.resolved]);
    setNotice("");
    setHover(null);
    setTap(null);
  };

  const closeEditor = () => {
    setEditingId(null);
    setPending([]);
    setHover(null);
    setTap(null);
    setConfirmDiscard(false);
  };

  const requestClose = () => {
    if (dirty) setConfirmDiscard(true);
    else closeEditor();
  };

  const addOne = (card: NexianCard) => {
    if (inPending(card.name) >= player.usableCopies(card.name)) {
      setNotice(
        `Você só tem ${player.usableCopies(card.name)} cópia(s) de ${card.name}.`
      );
      return;
    }
    if (pending.length >= MAX_DECK_CARDS) {
      setNotice(
        `Deck cheio (${MAX_DECK_CARDS}/${MAX_DECK_CARDS}). Remova uma carta para adicionar outra.`
      );
      return;
    }
    setNotice("");
    setPending((prev) => [...prev, card]);
  };

  const removeOne = (card: NexianCard) => {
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
      `${card.name} desmontada: ${gained.materials
        .map(
          (material) =>
            `+${material.quantity} ${materialById(material.materialId)?.name ?? material.materialId}`
        )
        .join(" · ")}.`
    );
  };

  const save = () => {
    if (!editing) return;
    try {
      player.updateDeck(editing.id, pending);
      createPlayer(player.toProps());
      setNotice(`${editing.name} salvo com ${pending.length} carta(s).`);
      closeEditor();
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
          Três decks: o iniciante e dois seus. Toque num deck para
          montar: embaixo ficam os cards para escolher e tirar a
          seleção, em cima o deck sendo montado em cards. Salvar fecha os dois
          mostradores. O botão Usar faz do deck o de batalha.
          {player.devAllCards
            ? " A chave DEV está ligada: todos os cards liberados para teste."
            : ""}
        </HelpTip>
      </div>
      <p className={styles.note}>
        Toque num deck para montar
        {player.devAllCards ? " · DEV ligado" : ""}
      </p>

      <div className={styles.deckBoxes} role="group" aria-label="Seus decks">
        {decks.map((deck) => {
          const isActive = deck.id === player.activeDeckId;
          const cards = deck.resolved;
          const types = typeCounts(cards);
          const manas = manaCounts(cards);
          const biological = cards.filter((c) => isCorruptedCard(c)).length;
          return (
            <div
              key={deck.id}
              className={`${styles.deckBox} ${isActive ? styles.deckBoxActive : ""}`}
            >
              <button
                type="button"
                className={styles.deckBoxMain}
                onClick={() => openDeck(deck.id)}
                aria-label={`Montar ${deck.name}, ${cards.length} de ${MAX_DECK_CARDS} cards`}
              >
                <span className={styles.deckBoxHead}>
                  <DeckIcon size={20} />
                  <span className={styles.deckBoxName}>{deck.name}</span>
                  <span className={styles.deckBoxTotal}>
                    {cards.length}
                    <small>/{MAX_DECK_CARDS}</small>
                  </span>
                </span>
                <span
                  className={styles.deckBoxTypes}
                  aria-label="Cards por tipo"
                >
                  {TYPE_SLOTS.map((slot) => {
                    const count = types.get(slot) ?? 0;
                    return (
                      <span
                        key={slot}
                        className={`${styles.typeCount} ${count === 0 ? styles.typeCountZero : ""}`}
                        title={`${SLOT_LABELS[slot]}: ${count}`}
                      >
                        <SlotIcon slot={slot} size={17} />
                        <b>{count}</b>
                      </span>
                    );
                  })}
                </span>
                <span
                  className={styles.deckBoxMana}
                  aria-label="Cards por custo de mana"
                >
                  {manas.length === 0 && biological === 0 ? (
                    <span className={styles.manaEmpty}>Sem cards aqui</span>
                  ) : (
                    <>
                      {manas.map(({ cost, count }) => (
                        <span
                          key={cost}
                          className={styles.manaCount}
                          title={`${count} card(s) de ${cost} de mana`}
                        >
                          <ManaCrystalIcon size={13} />
                          {cost}
                          <b>×{count}</b>
                        </span>
                      ))}
                      {biological > 0 && (
                        <span
                          className={styles.manaCount}
                          title={`${biological} card(s) biológico(s), pagam HP`}
                        >
                          <StatIcon stat="hpMax" size={13} />
                          HP
                          <b>×{biological}</b>
                        </span>
                      )}
                    </>
                  )}
                </span>
              </button>
              <span className={styles.deckBoxFoot}>
                {isActive ? (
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
                )}
              </span>
            </div>
          );
        })}
      </div>

      {notice && !editing && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}

      {editing && (
        <>
          {/* Selecionador simplificado de cima: o deck sendo
              montado, remover e salvar fechando os dois. */}
          <section
            className={styles.topStrip}
            role="dialog"
            aria-label={`Deck sendo montado: ${editing.name}`}
            data-deck-top-strip=""
          >
            <div className={styles.topHead}>
              <strong>{editing.name}</strong>
              <span className={styles.topCount}>
                {pending.length}/{MAX_DECK_CARDS}
                {pending.length === MAX_DECK_CARDS
                  ? " · completo"
                  : pending.length === 0
                    ? " · vazio"
                    : ` · faltam ${MAX_DECK_CARDS - pending.length}`}
              </span>
              <span className={styles.topActions}>
                <GameButton
                  variant="primary"
                  small
                  className={styles.saveButton}
                  onClick={save}
                >
                  Salvar deck
                </GameButton>
                <button
                  type="button"
                  className={styles.topClose}
                  aria-label="Fechar montagem sem salvar"
                  onClick={requestClose}
                >
                  ✕
                </button>
              </span>
            </div>
            <div
              className={styles.topTypes}
              aria-label="Quantidade de cada tipo no deck"
              data-deck-top-types=""
            >
              {TYPE_SLOTS.map((slot) => {
                const count = typeCounts(pending).get(slot) ?? 0;
                return (
                  <span
                    key={slot}
                    className={`${styles.topTypeCount} ${count === 0 ? styles.typeCountZero : ""}`}
                    title={`${SLOT_LABELS[slot]}: ${count}`}
                  >
                    <SlotIcon slot={slot} size={15} />
                    <b>{count}</b>
                  </span>
                );
              })}
            </div>
            <div className={styles.topScroll}>
              {grouped.length === 0 ? (
                <span className={styles.topEmpty}>
                  <DeckIcon size={18} /> Sem cards aqui — escolha embaixo
                </span>
              ) : (
                <ul className={styles.topTrack} aria-label="Cards do deck">
                  {grouped.map(({ card, count }) => (
                    <li key={card.name} className={styles.topItem}>
                      <button
                        type="button"
                        className={styles.topCard}
                        onClick={() => setPreview(card)}
                        aria-label={`Ver ${card.name} ampliada`}
                      >
                        <Card card={card} variant="plain" inDeck />
                        {count > 1 && (
                          <span className={styles.topCardCount}>
                            ×{count}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {notice && (
              <p className={styles.topNotice} role="status">
                {notice}
              </p>
            )}
          </section>

          {/* Selecionador de baixo: fica aberto escolhendo, a
              carta escolhida sobe para o de cima. */}
          <CardShowcase
            title="Cards"
            subtitle={`${available.length} cards · clique para pôr no deck`}
            ariaLabel={`Cards para montar ${editing.name}`}
            closeLabel="Fechar montagem sem salvar"
            onClose={requestClose}
            listLabel="Cards disponíveis para o deck"
            filters={
              <>
                <input
                  className={styles.search}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar card…"
                  aria-label="Buscar card para o deck"
                />
                <CardIconFilters filters={filters} onChange={setFilters} />
              </>
            }
            empty={
              available.length === 0 ? (
                <EmptyCardSlot
                  label={filterApplied ? "Nenhum card" : "Sem cards aqui"}
                  onClearFilters={
                    filterApplied
                      ? () => {
                          setSearch("");
                          setFilters(defaultCardFilters("cost"));
                        }
                      : undefined
                  }
                />
              ) : undefined
            }
          >
            {available.map((card) => {
              const count = inPending(card.name);
              const usable = player.usableCopies(card.name);
              const spare = spareCount(card);
              const full =
                count >= usable || pending.length >= MAX_DECK_CARDS;
              return (
                <li key={card.name} className={styles.pickItem}>
                  <button
                    type="button"
                    data-card-name={card.name}
                    className={`${styles.pickCard} ${count > 0 ? styles.pickCardIn : ""}`}
                    aria-label={`Pôr ${card.name} no deck`}
                    onMouseEnter={(event) =>
                      setHover({
                        card,
                        left: event.currentTarget.getBoundingClientRect().left,
                        width:
                          event.currentTarget.getBoundingClientRect().width,
                      })
                    }
                    onMouseLeave={() => setHover(null)}
                    onContextMenu={(event) => event.preventDefault()}
                    onPointerDown={(event) => {
                      if (
                        !window.matchMedia?.(
                          "(hover: none) and (pointer: coarse)"
                        )?.matches
                      )
                        return;
                      holdFired.current = false;
                      holdStart.current = {
                        x: event.clientX,
                        y: event.clientY,
                      };
                      cancelHoldTimerKeepStart();
                      holdTimer.current = window.setTimeout(() => {
                        holdFired.current = true;
                        setTap(null);
                        setHold(card);
                      }, 350);
                    }}
                    onPointerMove={(event) => {
                      const start = holdStart.current;
                      if (!start) return;
                      if (
                        Math.hypot(
                          event.clientX - start.x,
                          event.clientY - start.y
                        ) > 12
                      )
                        cancelHoldTimer();
                    }}
                    onPointerUp={cancelHoldTimer}
                    onPointerCancel={cancelHoldTimer}
                    onClick={() => {
                      if (holdFired.current) {
                        holdFired.current = false;
                        return;
                      }
                      setHover(null);
                      if (
                        window.matchMedia?.(
                          "(hover: none) and (pointer: coarse)"
                        )?.matches
                      ) {
                        setTap(card);
                      } else {
                        addOne(card);
                      }
                    }}
                  >
                    <Card
                      card={card}
                      variant="plain"
                      inDeck={count > 0}
                      disabled={full}
                    />
                    <span className={styles.pickMeta}>
                      {count}/{usable} no deck{card.devOnly ? " · DEV" : ""}
                    </span>
                  </button>
                  {count > 0 && (
                    <GameButton
                      variant="icon"
                      small
                      className={styles.removeButton}
                      onClick={() => removeOne(card)}
                      aria-label={`Tirar uma cópia de ${card.name} do deck`}
                      title="Tirar do deck"
                    >
                      <MinusIcon size={14} />
                    </GameButton>
                  )}
                  {spare > 0 && (
                    <GameButton
                      variant="icon"
                      small
                      className={styles.dismantleButton}
                      onClick={() => setDismantling(card)}
                      aria-label={`Desmontar uma cópia sobrando de ${card.name}`}
                      title="Desmontar cópia sobrando"
                    >
                      <DismantleIcon size={15} />
                    </GameButton>
                  )}
                </li>
              );
            })}
          </CardShowcase>

          {hover && (
            <CardHoverPreview
              card={hover.card}
              left={hover.left}
              width={hover.width}
            />
          )}
          {tap && (
            <CardTapPreview
              card={tap}
              reason={`${inPending(tap.name)}/${player.usableCopies(tap.name)} no deck`}
              onClose={() => setTap(null)}
              actions={
                <>
                  <GameButton variant="ghost" onClick={() => setTap(null)}>
                    Voltar
                  </GameButton>
                  {inPending(tap.name) > 0 && (
                    <GameButton
                      variant="ghost"
                      onClick={() => {
                        removeOne(tap);
                        setTap(null);
                      }}
                    >
                      <MinusIcon size={16} /> Tirar do deck
                    </GameButton>
                  )}
                  <GameButton
                    variant="primary"
                    onClick={() => {
                      addOne(tap);
                      setTap(null);
                    }}
                  >
                    <PlusIcon size={16} /> Pôr no deck
                  </GameButton>
                </>
              }
            />
          )}
          {hold && (
            <div
              className={styles.holdOverlay}
              data-card-hold-preview=""
              aria-hidden="true"
            >
              <div className={styles.holdStage}>
                <div className={styles.holdCard}>
                  <Card card={hold} />
                </div>
                <CardExplanation card={hold} className={styles.holdInfo} />
              </div>
            </div>
          )}
        </>
      )}

      {confirmDiscard && (
        <DecisionPopup
          title="Sair sem salvar?"
          text="As mudanças deste deck ainda não foram salvas."
          confirmLabel="Sair sem salvar"
          cancelLabel="Continuar montando"
          onCancel={() => setConfirmDiscard(false)}
          onConfirm={closeEditor}
        />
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
