import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  MAX_DECK_CARDS,
  type Player,
  type PlayerProps,
} from "../../../../core/entities/Player";
import {
  isCorruptedCard,
  type NexianCard,
} from "../../../../core/types/CardsTypes";
import { forgeEffectLines } from "../../../../core/services/Forge";
import Card from "../../../../components/Card";
import { cardTypeLabel, RARITY_LABELS } from "../../../../ui/labels";
import { CardTypeIcon, MinusIcon, PlusIcon } from "../../../../ui/icons";
import styles from "./DeckPanel.module.css";

/**
 * Deck building in the alchemist screen (Humberto, 25/12):
 * three decks -- starter plus two of the player's -- edited
 * here without undoing the others, active deck switched here
 * or on the player page. With the development key every card
 * can be tested in a deck.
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
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState(false);
  const [preview, setPreview] = useState<NexianCard | null>(null);

  const available = useMemo(() => {
    const byName = new Map<string, NexianCard>();
    for (const card of player.effectiveCards) {
      if (!byName.has(card.name)) byName.set(card.name, card);
    }
    const term = search.trim().toLowerCase();
    return [...byName.values()]
      .filter((card) => term === "" || card.name.toLowerCase().includes(term))
      .sort(
        (a, b) =>
          Number(!!a.devOnly) - Number(!!b.devOnly) ||
          a.manaCost - b.manaCost ||
          a.name.localeCompare(b.name)
      );
  }, [player, search]);

  if (!editing) return null;

  const inPending = (name: string) =>
    pending.filter((c) => c.name === name).length;
  const dirty =
    pending.map((c) => c.name).sort().join("|") !==
    [...editing.cards].sort().join("|");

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

  return (
    <div className={styles.wrap}>
      <h3 className={styles.title}>Montagem de Deck</h3>
      <p className={styles.note}>
        Três decks: o iniciante e dois seus. Edite um sem desfazer o
        outro{player.devAllCards ? " — chave DEV ligada, todos os cards liberados para teste" : ""}.
      </p>

      <div className={styles.deckTabs} role="group" aria-label="Seus decks">
        {decks.map((deck) => (
          <div
            key={deck.id}
            className={`${styles.deckTab} ${deck.id === editing.id ? styles.deckTabActive : ""}`}
          >
            <button
              type="button"
              className={styles.deckTabMain}
              onClick={() => selectDeck(deck.id)}
              aria-pressed={deck.id === editing.id}
            >
              <span className={styles.deckTabName}>{deck.name}</span>
              <span className={styles.deckTabMeta}>
                {deck.id === editing.id ? pending.length : deck.cards.length}/
                {MAX_DECK_CARDS} cartas
                {deck.id === player.activeDeckId ? " · em batalha" : ""}
              </span>
            </button>
            {deck.id !== player.activeDeckId && (
              <button
                type="button"
                className={styles.activateButton}
                onClick={() => activate(deck.id)}
                aria-label={`Usar ${deck.name} em batalha`}
              >
                Usar
              </button>
            )}
          </div>
        ))}
      </div>

      <div className={styles.body}>
        <div className={styles.available}>
          <input
            className={styles.search}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar card…"
            aria-label="Buscar card para o deck"
          />
          <div className={styles.gridScroll}>
            <div className={styles.grid}>
              {available.map((card) => {
                const count = inPending(card.name);
                const usable = player.usableCopies(card.name);
                return (
                  <div key={card.name} className={styles.item}>
                    <div className={styles.cardSlot}>
                      <Card card={card} variant="plain" inDeck={count > 0} onClick={() => setPreview(card)} />
                    </div>
                    <span className={styles.badge}>
                      {count}/{usable} no deck{card.devOnly ? " · DEV" : ""}
                    </span>
                    <div className={styles.itemActions}>
                      <button
                        type="button"
                        className={styles.smallButton}
                        onClick={() => removeOne(card)}
                        disabled={count === 0}
                        aria-label={`Tirar ${card.name} do deck`}
                      >
                        <MinusIcon size={18} />
                      </button>
                      <button
                        type="button"
                        className={styles.smallButton}
                        onClick={() => addOne(card)}
                        disabled={count >= usable || pending.length >= MAX_DECK_CARDS}
                        aria-label={`Pôr ${card.name} no deck`}
                      >
                        <PlusIcon size={18} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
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
              ? "Deck vazio: ponha cards com o botão +."
              : pending.length === MAX_DECK_CARDS
                ? "Deck completo! Pronto para batalhar."
                : `Faltam ${MAX_DECK_CARDS - pending.length} carta(s) para completar.`}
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
                  <CardTypeIcon card={card} size={16} />
                  <span className={styles.deckItemName}>
                    {card.name}
                    {count > 1 ? ` ×${count}` : ""}
                  </span>
                  <span className={styles.deckItemCost}>
                    {isCorruptedCard(card) ? `${card.hpCostPercent}% HP` : `${card.manaCost} mana`}
                  </span>
                </button>
                <button
                  type="button"
                  className={styles.deckItemRemove}
                  onClick={() => removeOne(card)}
                  aria-label={`Remover uma cópia de ${card.name} do deck`}
                >
                  <MinusIcon size={16} />
                </button>
              </div>
            ))}
          </div>
          {dirty && !saved && (
            <p className={styles.deckMsg}>Você mudou o deck — salve para valer.</p>
          )}
          <button
            type="button"
            className={styles.saveButton}
            onClick={save}
            disabled={saved || !dirty}
          >
            {saved ? "✓ DECK SALVO!" : dirty ? "SALVAR DECK" : "DECK SALVO"}
          </button>
        </aside>
      </div>

      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}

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
              <Card card={preview} variant="detail" />
              <div className={styles.previewInfo}>
                <h4 className={styles.previewName}>{preview.name}</h4>
                <p className={styles.previewMeta}>
                  {cardTypeLabel(preview)} · {RARITY_LABELS[preview.rarity]}
                  {preview.devOnly ? " · DEV" : ""}
                </p>
                <ul className={styles.previewEffects}>
                  {forgeEffectLines(preview).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
