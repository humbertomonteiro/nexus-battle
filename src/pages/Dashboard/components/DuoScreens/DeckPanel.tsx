import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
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
  CardHoverPreview,
  CardPressPreview,
  EmptyCardSlot,
} from "../../../../ui/CardShowcase";
import { usePressPreview } from "../../../../ui/usePressPreview";
import CardZoom from "../../../../ui/CardZoom";
import StoryCharacterFigure from "../../../../ui/StoryCharacterFigure";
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
  MinusIcon,
  SlotIcon,
  StatIcon,
} from "../../../../ui/icons";
import {
  activeBuild,
  evaluateBuilds,
  GRADE_ROMAN,
} from "../../../../core/services/AlchemistBuilds";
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
 * para ele e o botão Salvar deck fecha os dois. Clicar põe
 * no deck e clicar no já selecionado tira; detalhe do card
 * no hover desktop e, no mobile, só pressionando (soltou,
 * fechou) — o mesmo `usePressPreview` de toda mostrador.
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

/** Guia de equipamentos acima dos boxes (Humberto, 28/12):
 * ícone de cada peça abre balão curto, igual categoria/? --
 * stats que a peça pode ter e a reação dela. */
const EQUIPMENT_HELP: {
  slot: EquipmentSlot;
  label: string;
  align: "left" | "center" | "right";
  text: React.ReactNode;
}[] = [
  {
    slot: "head",
    label: "Elmo",
    align: "left",
    text: (
      <>
        <strong>Elmo.</strong> Stats: Precisão, Resistência e Crítico.
        Reação: anula desvio das perneiras, gastando 1 de duração e
        sinergia. Só perneiras — não anula Instinto, Ilusão nem escudo.
      </>
    ),
  },
  {
    slot: "chest",
    label: "Peitoral",
    align: "center",
    text: (
      <>
        <strong>Peitoral.</strong> Stats: Defesa e Resistência, com a
        maior capacidade de Defesa. Reação: quebra para evitar o
        crítico; o aviso mostra o crítico vindo e você decide.
      </>
    ),
  },
  {
    slot: "arms",
    label: "Manoplas",
    align: "center",
    text: (
      <>
        <strong>Manoplas.</strong> Stats: ATK físico ou ATK elemental,
        nunca os dois, e Resistência. Reação: contra-ataque, gastando
        1 de duração e sinergia.
      </>
    ),
  },
  {
    slot: "legs",
    label: "Perneiras",
    align: "center",
    text: (
      <>
        <strong>Perneiras.</strong> Stats: Velocidade, Precisão e
        Resistência. Reação: chance de desviar do ataque inteiro —
        20/30/40/45% por raridade — gastando 1 de duração e sinergia.
      </>
    ),
  },
  {
    slot: "rightHand",
    label: "Arma",
    align: "center",
    text: (
      <>
        <strong>Arma.</strong> Stats: ATK físico, ATK elemental e
        Crítico; híbrida tem os dois ATKs. Duas mãos ocupa também o
        escudo e vale 120% de duas armas de uma mão. Sem reação
        própria.
      </>
    ),
  },
  {
    slot: "leftHand",
    label: "Escudo",
    align: "right",
    text: (
      <>
        <strong>Escudo.</strong> Só pool de resistência, sem stat
        passivo: equipado, o pool absorve dano antes do HP.
        Reação só de escudo não equipado, com mana sobrando e sem
        comer o próximo turno; ativa com espaço ou arma para
        descartar, inativa com escudo nos dois slots.
      </>
    ),
  },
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

/** Gasto de mana igual à demonstração de tipos (Humberto,
 *  28/12): grade fixa de 5 colunas x 2 linhas -- custos 1 a 9
 *  e a célula HP dos biológicos --, cristal com o gasto
 *  dentro como no card e quantos cards embaixo, zero apagado.
 *  Linha por custo quebrava o box com vários gastos. */
const MANA_COSTS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function manaCounts(cards: NexianCard[]): Map<number, number> {
  const counts = new Map<number, number>();
  for (const card of cards) {
    if (isCorruptedCard(card)) continue;
    counts.set(card.manaCost, (counts.get(card.manaCost) ?? 0) + 1);
  }
  return counts;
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
    defaultCardFilters("cost"),
  );
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<NexianCard | null>(null);
  const [dismantling, setDismantling] = useState<NexianCard | null>(null);
  const [hover, setHover] = useState<{
    card: NexianCard;
    left: number;
    width: number;
  } | null>(null);
  const { pressItem, pressHandlers, consumePressClick } =
    usePressPreview<NexianCard>();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // Tutorial pós-recompensa da história (30/12): Edran/Tharok
  // guiando aqui dentro até salvar o deck — antes o tutorial
  // era só um texto no cartão e o Humberto não viu.
  const [storyGuide, setStoryGuide] = useState<{
    speaker: string;
    text: string;
    rewardCard?: string;
    manualAfterDeck?: boolean;
  } | null>(() => {
    try {
      const raw = window.localStorage.getItem("nexus-story-tutorial");
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed?.kind === "deck"
        ? {
            speaker: parsed.speaker,
            text: parsed.text,
            rewardCard: parsed.rewardCard,
            manualAfterDeck: parsed.manualAfterDeck,
          }
        : null;
    } catch {
      return null;
    }
  });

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
        a.card.name.localeCompare(b.card.name),
    );
  }, [pending]);

  const inPending = (name: string) =>
    pending.filter((c) => c.name === name).length;
  const dirty =
    editing != null &&
    pending
      .map((c) => c.name)
      .sort()
      .join("|") !== [...editing.cards].sort().join("|");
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
      (c) => c.name === card.name,
    ).length;
    const inSavedDecks = Math.max(
      0,
      ...player.decks.map(
        (deck) => deck.cards.filter((name) => name === card.name).length,
      ),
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
  };

  const closeEditor = () => {
    setEditingId(null);
    setPending([]);
    setHover(null);
    setConfirmDiscard(false);
  };

  const requestClose = () => {
    if (dirty) setConfirmDiscard(true);
    else closeEditor();
  };

  const addOne = (card: NexianCard) => {
    if (inPending(card.name) >= player.usableCopies(card.name)) {
      setNotice(
        `Você só tem ${player.usableCopies(card.name)} cópia(s) de ${card.name}.`,
      );
      return;
    }
    if (pending.length >= MAX_DECK_CARDS) {
      setNotice(
        `Deck cheio (${MAX_DECK_CARDS}/${MAX_DECK_CARDS}). Remova uma carta para adicionar outra.`,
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
            `+${material.quantity} ${materialById(material.materialId)?.name ?? material.materialId}`,
        )
        .join(" · ")}.`,
    );
  };

  const save = () => {
    if (!editing) return;
    // Tutorial da missão 1: só salva com o escudo recebido no
    // deck — salvar sem ele pularia a lição (31/12).
    if (
      storyGuide?.rewardCard &&
      !pending.some((card) => card.name === storyGuide.rewardCard)
    ) {
      setNotice(
        `Adicione o ${storyGuide.rewardCard} ao deck antes de salvar.`,
      );
      return;
    }
    try {
      player.updateDeck(editing.id, pending);
      createPlayer(player.toProps());
      setNotice(`${editing.name} salvo com ${pending.length} carta(s).`);
      if (storyGuide) {
        const manualAfterDeck = storyGuide.manualAfterDeck;
        setStoryGuide(null);
        try {
          if (manualAfterDeck) {
            // Salvar o deck entrega o manual: o guia do Edran
            // continua no Dashboard (ícone -> inventário).
            window.localStorage.setItem(
              "nexus-story-tutorial",
              JSON.stringify({ kind: "manual", step: 0 }),
            );
            window.dispatchEvent(new Event("nexus-story-manual-guide"));
          } else {
            window.localStorage.removeItem("nexus-story-tutorial");
          }
        } catch { /* sem storage */ }
      }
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

  const activeDeck =
    decks.find((d) => d.id === player.activeDeckId) ?? decks[0];
  const builds = evaluateBuilds(activeDeck?.resolved ?? []);
  const currentBuild = activeBuild(activeDeck?.resolved ?? []);
  const [, setDeckTick] = useState(0);
  const cycleDeck = () => {
    const index = decks.findIndex((d) => d.id === activeDeck?.id);
    const next = decks[(index + 1) % decks.length];
    if (next) {
      activate(next.id);
      setDeckTick((t) => t + 1);
    }
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.headRow}>
        <h3 className={styles.title}>Montagem de Deck</h3>
        <HelpTip label="Como funciona a montagem de deck">
          Três decks: o iniciante e dois seus. Só o deck de batalha fica
          no painel, com as especializações dele; o botão Trocar deck
          passa para o próximo. Toque no deck para montar: embaixo ficam
          os cards para escolher e tirar a seleção, em cima o deck sendo
          montado em cards. Salvar fecha os dois mostradores. A alcunha
          vem do deck usado em batalha.
          {player.devAllCards
            ? " A chave DEV está ligada: todos os cards liberados para teste."
            : ""}
        </HelpTip>
      </div>
      {storyGuide && (
        <div className={styles.storyGuide} data-story-deck-guide="">
          <StoryCharacterFigure
            name={storyGuide.speaker}
            active
            className={styles.storyGuideFigure}
          />
          <p className={styles.storyGuideText}>
            <strong>{storyGuide.speaker}:</strong> {storyGuide.text}{" "}
            {editing
              ? storyGuide.rewardCard &&
                pending.some((card) => card.name === storyGuide.rewardCard)
                ? `${storyGuide.rewardCard} no deck. Agora toque em Salvar deck, na faixa de cima.`
                : storyGuide.rewardCard
                  ? `Clique no ${storyGuide.rewardCard} no seletor de baixo para pôr no deck — clicar de novo tira. Depois toque em Salvar deck, na faixa de cima.`
                  : "Clique no card novo no seletor de baixo para pôr no deck — clicar de novo tira. Depois toque em Salvar deck, na faixa de cima."
              : "Toque no deck marcado Em batalha para abrir a montagem."}
          </p>
        </div>
      )}
      <p className={styles.note}>
        Toque no deck de batalha para montar
        {player.devAllCards ? " · DEV ligado" : ""}
      </p>

      <div
        className={styles.equipmentGuide}
        role="group"
        aria-label="Equipamentos: toque num ícone para explicar"
        data-equipment-guide=""
      >
        <span className={styles.equipmentGuideLabel}>Equipamentos</span>
        {EQUIPMENT_HELP.map((item) => (
          <HelpTip
            key={item.slot}
            label={`${item.label}: stats e reação`}
            align={item.align}
            trigger={<SlotIcon slot={item.slot} size={22} />}
            buttonClassName={styles.equipmentGuideButton}
          >
            {item.text}
          </HelpTip>
        ))}
      </div>

      {notice && !editing && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}

      <div className={styles.deckArea}>
        {activeDeck && (() => {
          const cards = activeDeck.resolved;
          const types = typeCounts(cards);
          const manas = manaCounts(cards);
          const biological = cards.filter((c) => isCorruptedCard(c)).length;
          const presentCosts = MANA_COSTS.filter(
            (cost) => (manas.get(cost) ?? 0) > 0
          );
          return (
            <div className={`${styles.deckBox} ${styles.deckBoxActive}`}>
              <span className={styles.deckBoxFoot}>
                <span className={styles.activeBadge}>Em batalha</span>
                <GameButton
                  variant="primary"
                  small
                  onClick={cycleDeck}
                  aria-label="Trocar de deck"
                >
                  Trocar deck
                </GameButton>
              </span>
              <button
                type="button"
                className={styles.deckBoxMain}
                onClick={() => openDeck(activeDeck.id)}
                aria-label={`Montar ${activeDeck.name}, ${cards.length} de ${MAX_DECK_CARDS} cards`}
              >
                <span className={styles.deckBoxHead}>
                  <DeckIcon size={20} />
                  <span className={styles.deckBoxName}>{activeDeck.name}</span>
                  <span className={styles.deckBoxTotal}>
                    {cards.length}
                    <small>/{MAX_DECK_CARDS}</small>
                  </span>
                </span>
                <span className={styles.deckBoxTypes} aria-label="Cards por tipo">
                  {TYPE_SLOTS.map((slot) => {
                    const count = types.get(slot) ?? 0;
                    return (
                      <span
                        key={slot}
                        className={`${styles.typeCount} ${count === 0 ? styles.typeCountZero : ""}`}
                        title={`${SLOT_LABELS[slot]}: ${count}`}
                      >
                        <SlotIcon slot={slot} size={30} />
                        <b>{count}</b>
                      </span>
                    );
                  })}
                </span>
                <span
                  className={styles.deckBoxMana}
                  aria-label="Cards por custo de mana"
                  data-deck-mana-grid=""
                >
                  {presentCosts.map((cost) => (
                    <span
                      key={cost}
                      className={styles.manaCount}
                      title={`${manas.get(cost)} card(s) de ${cost} de mana`}
                    >
                      <span className={styles.manaOrb} aria-hidden="true">
                        {cost}
                      </span>
                      <b>{manas.get(cost)}</b>
                    </span>
                  ))}
                  {biological > 0 && (
                    <span
                      className={styles.manaCount}
                      title={`${biological} card(s) biológico(s), pagam HP`}
                    >
                      <span
                        className={`${styles.manaOrb} ${styles.manaOrbHp}`}
                        aria-hidden="true"
                      >
                        <StatIcon stat="hpMax" size={16} />
                      </span>
                      <b>{biological}</b>
                    </span>
                  )}
                </span>
              </button>
            </div>
          );
        })()}

        <section
          className={styles.specialization}
          aria-label="Especializações do deck"
          data-deck-specialization=""
        >
          <div className={styles.specHead}>
            <h4 className={styles.specTitle}>Especializações do deck</h4>
            <span className={styles.specActive}>
              {currentBuild ? "1 ativa" : "nenhuma ativa"}
            </span>
          </div>
          {currentBuild ? (
            <p className={styles.specNickname} data-build-nickname="">
              {player.name}, {currentBuild.nickname}
              <span className={styles.specGrade}>
                Grau {GRADE_ROMAN[currentBuild.grade]}
              </span>
            </p>
          ) : (
            <p className={styles.specNickname}>
              Sem alcunha neste deck
              <span className={styles.specGrade}>3 cartas a 30% ativam</span>
            </p>
          )}
          <div className={styles.specRows}>
            {builds.map((build) => {
              const isActive =
                currentBuild?.definition.piece === build.definition.piece;
              const pct = Math.min(
                100,
                Math.round((build.valid / build.needed) * 100)
              );
              return (
                <div
                  key={build.definition.piece}
                  className={`${styles.specRow} ${isActive ? styles.specRowActive : ""}`}
                  title={build.definition.effects.join(" ")}
                >
                  <span className={styles.specRowHead}>
                    <SlotIcon slot={build.definition.slot} size={20} />
                    <b>{build.definition.label}</b>
                    {build.grade > 0 && (
                      <span className={styles.specRowGrade}>
                        {build.nickname} · Grau {GRADE_ROMAN[build.grade]}
                      </span>
                    )}
                    <span className={styles.specCount}>
                      {build.valid}/{build.needed} cartas válidas
                    </span>
                  </span>
                  <span className={styles.specBar} aria-hidden="true">
                    <span
                      className={styles.specBarFill}
                      style={{ width: `${pct}%` }}
                    />
                  </span>
                  <span className={styles.specRowFoot}>
                    <span>
                      Grau {GRADE_ROMAN[build.nextGrade]} · {build.percent}%
                      aprimoramento
                      {build.nextGrade === 3 ? " · uma a 100%" : ""}
                    </span>
                    <span>
                      {build.grade >= 3
                        ? "Concluído"
                        : build.missing > 0
                          ? `Faltam ${build.missing}`
                          : "Concluído"}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {editing && (
        <>
          {/* Selecionador simplificado de cima: o deck sendo
              montado, remover e salvar fechando os dois. */}
          {createPortal(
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
                          <span className={styles.topCardCount}>×{count}</span>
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
          </section>,
          document.body,
          )}

          {/* Selecionador de baixo: fica aberto escolhendo, a
              carta escolhida sobe para o de cima. */}
          <CardShowcase
            placement="fullScreen"
            title="Cards"
            subtitle={`${available.length} cards · clique põe · clique de novo tira · segure p/ detalhes`}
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
              const full = count >= usable || pending.length >= MAX_DECK_CARDS;
              return (
                <li key={card.name} className={styles.pickItem}>
                  <button
                    type="button"
                    data-card-name={card.name}
                    className={`${styles.pickCard} ${count > 0 ? styles.pickCardIn : ""}`}
                    aria-label={
                      count > 0
                        ? `Tirar ${card.name} do deck`
                        : `Pôr ${card.name} no deck`
                    }
                    onMouseEnter={(event) =>
                      setHover({
                        card,
                        left: event.currentTarget.getBoundingClientRect().left,
                        width:
                          event.currentTarget.getBoundingClientRect().width,
                      })
                    }
                    onMouseLeave={() => setHover(null)}
                    aria-pressed={count > 0}
                    {...pressHandlers(card)}
                    onClick={() => {
                      if (consumePressClick()) return;
                      setHover(null);
                      if (count > 0) removeOne(card);
                      else addOne(card);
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
          {pressItem && (
            <CardPressPreview
              card={pressItem}
              reason={`${inPending(pressItem.name)}/${player.usableCopies(pressItem.name)} no deck`}
            />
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
