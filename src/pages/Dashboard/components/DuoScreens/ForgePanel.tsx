import { useMemo, useState } from "react";
import type { Player, PlayerProps } from "../../../../core/entities/Player";
import type { NexianCard } from "../../../../core/types/CardsTypes";
import {
  FORGE_AFFIX_DESCRIPTIONS,
  FORGE_AFFIX_LABELS,
  FORGE_QUALITY_LABELS,
  applyForge,
  canAffordForge,
  forgeAffixOptions,
  forgeCapacityPercent,
  forgeCost,
  forgeEffectLines,
  nextCapacityLevel,
  type ForgeAffix,
  type ForgeQuality,
} from "../../../../core/services/Forge";
import { cardByName } from "../../../../data/NexianCards";
import Card from "../../../../components/Card";
import {
  CoinIcon,
  CreateCardIcon,
  FuseIcon,
  HammerIcon,
  JewelIcon,
  MaterialIcon,
  RarityIcon,
  SparkIcon,
} from "../../../../ui/icons";
import HelpTip from "../../../../ui/HelpTip";
import CardZoom from "../../../../ui/CardZoom";
import CardFilterPopup, {
  compareCardsBySort,
  defaultCardFilters,
  matchesCardFilters,
  type CardFilters,
} from "../../../../ui/CardFilterPopup";
import { RARITY_LABELS } from "../../../../ui/labels";
import type { ArmorSubclass, CardRarity } from "../../../../core/types/CardsTypes";
import {
  CREATION,
  CREATION_PATHS_BY_TYPE,
  CREATION_PATH_LABELS,
  biologicalIdentityText,
  creationBand,
  creationCost,
  parseScrollId,
  suggestedCreationName,
  type CreationPath,
} from "../../../../core/services/CardCreation";
import { MATERIALS, materialById } from "../../../../core/services/Economy";
import styles from "./DuoScreens.module.css";

/**
 * Forge I refined (Fase 5, Humberto 25/12): improvement in
 * capacity % with luck inside a guaranteed band, gate 30/70/100
 * by alchemist level, zoom on the card with details beside it, and an animation sized by how good the roll was.
 *
 * Redesign (Humberto, 26/12): three forge actions under the
 * subtitle -- improve card, create card, fuse relics (the last
 * two honest "em breve" until their phase). Improving picks a
 * deck (or every card), which opens the list showing the
 * real cards; choosing one closes the list and improves that
 * card. Deck sources sit horizontally under the forge actions
 * and the card stands on the right, leaving the wide left side
 * to analyze the improvement (Humberto, 26/12).
 */

interface LastRoll {
  cardName: string;
  gain: number;
  percent: number;
  quality: ForgeQuality;
  key: number;
}

export default function ForgePanel({
  player,
  createPlayer,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}) {
  const humanLevel = player.activeNexian.level;
  const economy = player.economy;
  const record = player.cardForge;
  const cap = forgeCapacityPercent(humanLevel);

  const owned = useMemo(() => {
    const byName = new Map<string, NexianCard>();
    for (const card of player.effectiveCards) {
      if (!byName.has(card.name)) byName.set(card.name, card);
    }
    return [...byName.values()];
  }, [player]);

  const [selectedName, setSelectedName] = useState(owned[0]?.name ?? "");
  const [action, setAction] = useState<"improve" | "create" | "fuse">(
    "improve"
  );
  // Which source list is open: a deck id, "all", or none.
  const [listSource, setListSource] = useState<string | null>(null);
  // Search + filter button live inside the card list (26/12).
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<CardFilters>(() =>
    defaultCardFilters("cost")
  );
  const [notice, setNotice] = useState("");
  const [createPath, setCreatePath] = useState<CreationPath>("weaponPhysical");
  const [createSubclass, setCreateSubclass] = useState<ArmorSubclass>("chestplate");
  const [createScrollId, setCreateScrollId] = useState("");
  const [createName, setCreateName] = useState("");
  const [createdCard, setCreatedCard] = useState<NexianCard | null>(null);
  const [zoom, setZoom] = useState(false);
  const [lastRoll, setLastRoll] = useState<LastRoll | null>(null);
  const selected = owned.find((c) => c.name === selectedName) ?? owned[0];
  if (!selected) {
    return (
      <div className={styles.centerInner}>
        <h3 className={styles.centerTitle}>Forja</h3>
        <p className={styles.centerNote}>Você ainda não tem cards para aprimorar.</p>
      </div>
    );
  }

  const state = record[selected.name] ?? {
    percent: 0,
    affixes: [],
    pendingAffixes: 0,
  };
  const atCap = state.percent >= 100;
  const gated = !atCap && state.percent >= cap;
  const cost = atCap ? null : forgeCost(selected, state.percent);
  const affordable = cost ? canAffordForge(economy, cost) : false;
  // Created pieces carry their own base snapshot; catalog cards
  // resolve by name. Using the forged selected card as its own
  // base would hide the improvement already earned.
  const base = selected.baseCard ?? cardByName(selected.name) ?? selected;
  // Simple details (Humberto, 25/12): only the values the forge
  // changes, base on the left and how it stands now on the right.
  const effectBase = forgeEffectLines(base);
  const effectNow = forgeEffectLines(selected);
  const effectFull = forgeEffectLines(
    applyForge(base, { percent: 100, affixes: state.affixes, pendingAffixes: 0 })
  );
  const detailRows = effectBase
    .map((line, i) => ({ base: line, now: effectNow[i] ?? line, full: effectFull[i] ?? line }))
    .filter((row) => row.full !== row.base || row.now !== row.base);
  const decks = player.decks;
  const listCards = (() => {
    if (!listSource) return [];
    const byName = new Map(owned.map((c) => [c.name, c]));
    const source =
      listSource === "all"
        ? owned
        : (decks.find((d) => d.id === listSource)?.cards ?? [])
            .map((name) => byName.get(name))
            .filter((c): c is NexianCard => !!c);
    const unique = [...new Map(source.map((c) => [c.name, c])).values()];
    const compare = compareCardsBySort(filters.sort);
    return unique
      .filter((card) => matchesCardFilters(card, filters, search))
      .sort((a, b) => {
        const devGroup = Number(!!a.devOnly) - Number(!!b.devOnly);
        return devGroup !== 0 ? devGroup : compare(a, b);
      });
  })();
  const deckLabel = (deck: (typeof decks)[number]) =>
    deck.id === "starter" ? "Deck 1" : deck.name;
  const listTitle =
    listSource === "all"
      ? "Cards"
      : (() => {
          const deck = decks.find((d) => d.id === listSource);
          return deck ? deckLabel(deck) : "";
        })();
  const rolling = lastRoll?.cardName === selected.name ? lastRoll : null;

  const forge = () => {
    const result = player.forgeCard(selected.name, humanLevel);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setLastRoll({
      cardName: selected.name,
      gain: result.gain,
      percent: result.percent,
      quality: result.quality,
      key: Date.now(),
    });
    setNotice(
      result.pendingAffixes > 0
        ? `${FORGE_QUALITY_LABELS[result.quality]}: +${result.gain}% — agora ${result.percent}%. Escolha o afixo ganho.`
        : `${FORGE_QUALITY_LABELS[result.quality]}: +${result.gain}% — ${selected.name} agora está em ${result.percent}%.`
    );
    createPlayer(player.toProps());
  };

  const chooseAffix = (affix: ForgeAffix) => {
    if (!player.chooseForgeAffix(selected.name, affix)) return;
    setNotice(
      `Afixo ${FORGE_AFFIX_LABELS[affix]} gravado em ${selected.name}.`
    );
    createPlayer(player.toProps());
  };

  // The scroll is the set recipe (26/12): choose the scroll
  // first -- piece type + rarity, or type + element/people for
  // biological -- then only what the type leaves open.
  const ownedScrolls = MATERIALS.filter(
    (m) => m.family === "scroll" && (economy.materials[m.id] ?? 0) > 0
  );
  const chosenScroll =
    ownedScrolls.find((m) => m.id === createScrollId) ?? ownedScrolls[0];
  const recipe = chosenScroll ? parseScrollId(chosenScroll.id) : null;
  const createRarity: CardRarity = recipe?.rarity ?? "common";
  const allowedPaths = recipe
    ? CREATION_PATHS_BY_TYPE[recipe.pieceType]
    : (["weaponPhysical"] as CreationPath[]);
  const effectivePath = allowedPaths.includes(createPath)
    ? createPath
    : allowedPaths[0];
  const band = creationBand(
    effectivePath, createRarity, createSubclass, recipe?.kind ?? "element"
  );
  const createCost = creationCost(
    effectivePath, createRarity, createSubclass, chosenScroll?.id ?? "",
    recipe?.kind ?? "element"
  );
  const suggestedName = suggestedCreationName(
    effectivePath, createRarity, createSubclass,
    recipe?.people, recipe?.element
  );
  const createGate = CREATION.levelGate[createRarity];
  const canCreate =
    !!recipe &&
    humanLevel >= createGate &&
    economy.coins >= createCost.coins &&
    (economy.materials[createCost.materialId] ?? 0) >= createCost.materialQuantity &&
    (economy.materials[createCost.scrollId] ?? 0) >= 1;
  const create = () => {
    const result = player.createCard(
      {
        path: effectivePath,
        rarity: createRarity,
        armorSubclass: createSubclass,
        scrollId: chosenScroll?.id,
        kind: recipe?.kind,
        people: recipe?.people,
        element: recipe?.element,
        name: createName.trim() || suggestedName,
      },
      humanLevel
    );
    if (!result.ok) { setNotice(result.reason); return; }
    setCreatedCard(result.card);
    setSelectedName(result.card.name);
    setCreateName("");
    setNotice(`${result.card.name} nasceu na forja e entrou na coleção.`);
    createPlayer(player.toProps());
  };

  return (
    <div className={styles.centerInner}>
      <div className={styles.centerTitleRow}>
        <h3 className={styles.centerTitle}>Forja</h3>
        <HelpTip label="Como funciona a forja">
          Aprimore um card com material e moeda. Cada aprimoramento sobe dentro
          de uma faixa garantida — a sorte decide se foi boa ou
          perfeita, nunca perdida. Seu alquimista (Nv. {humanLevel})
          alcança {cap}%
          {nextCapacityLevel(humanLevel)
            ? `; no nível ${nextCapacityLevel(humanLevel)} o teto sobe`
            : ""}
          . Aos 50% e 100% o card ganha um afixo à sua escolha.
          Lendária e biológica pedem joias perto do teto; a
          biológica usa Fragmento Biológico no lugar do material.
        </HelpTip>
      </div>
      <p className={styles.centerNote}>
        Aprimore um card · teto do alquimista {cap}%
      </p>

      <div className={styles.forgeActions} role="group" aria-label="Ações da forja">
        <button
          type="button"
          className={`${styles.forgeActionButton} ${action === "improve" ? styles.forgeActionActive : ""}`}
          aria-pressed={action === "improve"}
          onClick={() => setAction("improve")}
        >
          <HammerIcon size={20} />
          Melhorar card
        </button>
        <button
          type="button"
          className={`${styles.forgeActionButton} ${action === "create" ? styles.forgeActionActive : ""}`}
          aria-pressed={action === "create"}
          onClick={() => setAction("create")}
        >
          <CreateCardIcon size={20} />
          Criar card
        </button>
        <button
          type="button"
          className={`${styles.forgeActionButton} ${action === "fuse" ? styles.forgeActionActive : ""}`}
          aria-pressed={action === "fuse"}
          onClick={() => setAction("fuse")}
        >
          <FuseIcon size={20} />
          Fundir relíquias
        </button>
      </div>

      {action === "improve" && (
        <div className={styles.forgeSources} role="group" aria-label="Escolher de onde vem o card">
          {decks.map((deck) => (
            <button
              key={deck.id}
              type="button"
              className={`${styles.forgeSourceButton} ${listSource === deck.id ? styles.forgeSourceActive : ""}`}
              aria-pressed={listSource === deck.id}
              onClick={() => setListSource(listSource === deck.id ? null : deck.id)}
            >
              {deckLabel(deck)}
              <span>{deck.cards.length} cards</span>
            </button>
          ))}
          <button
            type="button"
            className={`${styles.forgeSourceButton} ${listSource === "all" ? styles.forgeSourceActive : ""}`}
            aria-pressed={listSource === "all"}
            onClick={() => setListSource(listSource === "all" ? null : "all")}
          >
            Cards
            <span>{owned.length} cards</span>
          </button>
        </div>
      )}

      {action === "fuse" ? (
        <div className={styles.forgeSoon}>
          <strong>Fundir relíquias</strong>
          <span>Em breve: fundir relíquias aqui na forja.</span>
        </div>
      ) : action === "create" ? (
        <div className={styles.createWrap}>
          {ownedScrolls.length === 0 ? (
            <p className={styles.forgeLine}>
              Sem Pergaminho de Forja — ele é a receita da peça: tipo e
              raridade vêm setados nele.
            </p>
          ) : (
            <>
              <div className={`${styles.createChoices} ${styles.createScrolls}`} role="group" aria-label="Pergaminho de forja">
                {ownedScrolls.map((scroll) => (
                  <button key={scroll.id} type="button"
                    className={`${styles.forgeSourceButton} ${chosenScroll?.id === scroll.id ? styles.forgeSourceActive : ""}`}
                    aria-pressed={chosenScroll?.id === scroll.id}
                    onClick={() => setCreateScrollId(scroll.id)}>
                    {scroll.name}<span>você tem {economy.materials[scroll.id] ?? 0}</span>
                  </button>
                ))}
              </div>
              {recipe && (
                <p className={styles.forgeLine} aria-label="Receita do pergaminho">
                  Receita: <strong>{chosenScroll?.name}</strong>
                  {createGate > 1 ? ` · abre no Nv. ${createGate}` : " · desde o início"}
                </p>
              )}
              {allowedPaths.length > 1 && (
                <div className={styles.createChoices} role="group" aria-label="Caminho da peça">
                  {allowedPaths.map((path) => (
                    <button key={path} type="button"
                      className={`${styles.forgeSourceButton} ${effectivePath === path ? styles.forgeSourceActive : ""}`}
                      aria-pressed={effectivePath === path}
                      onClick={() => setCreatePath(path)}>
                      {CREATION_PATH_LABELS[path]}
                    </button>
                  ))}
                </div>
              )}
              {recipe?.pieceType === "armor" && (
                <div className={styles.createChoices} role="group" aria-label="Peça de armadura">
                  {([["helmet","Elmo"],["chestplate","Peitoral"],["gauntlets","Manoplas"],["greaves","Perneiras"]] as [ArmorSubclass,string][]).map(([sub,label]) => (
                    <button key={sub} type="button"
                      className={`${styles.forgeSourceButton} ${createSubclass === sub ? styles.forgeSourceActive : ""}`}
                      aria-pressed={createSubclass === sub}
                      onClick={() => setCreateSubclass(sub)}>{label}</button>
                  ))}
                </div>
              )}
              <p className={styles.forgeLine} aria-label="Faixa do efeito">
                Faixa: <strong>{band.label}</strong>
              </p>
              {recipe?.kind && (
                <p className={styles.forgeLine} aria-label="Habilidade biológica">
                  {biologicalIdentityText(recipe.kind, recipe.people, recipe.element)}
                </p>
              )}
              <div className={styles.forgeCost} aria-label="Custo de criação">
                <span>Custo</span>
                <strong><CoinIcon size={17} /> {createCost.coins} moedas<small>você tem {economy.coins}</small></strong>
                <strong><MaterialIcon size={17} /> {createCost.materialQuantity}× {materialById(createCost.materialId)?.name}<small>você tem {economy.materials[createCost.materialId] ?? 0}</small></strong>
                <strong><SparkIcon size={17} /> 1× {materialById(createCost.scrollId)?.name ?? "Pergaminho de Forja"}<small>você tem {economy.materials[createCost.scrollId] ?? 0}</small></strong>
              </div>
              {humanLevel < createGate && (
                <p className={styles.forgeLine} role="status">Essa receita abre no nível {createGate} do alquimista.</p>
              )}
              <input
                className={styles.forgeSearch}
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder={suggestedName}
                aria-label="Nome da peça criada"
                maxLength={40}
              />
              <div className={styles.forgeAction}>
                <button type="button" className={styles.forgeButton} disabled={!canCreate} onClick={create}>
                  Criar na forja
                </button>
              </div>
            </>
          )}
          {notice && <p className={styles.forgeNotice} role="status">{notice}</p>}
          {createdCard && (
            <figure className={styles.forgeFigure}>
              <div className={styles.forgeCardWrap}><Card card={createdCard} variant="detail" /></div>
            </figure>
          )}
        </div>
      ) : listSource ? (
        <div className={styles.forgeListWrap}>
          <div className={styles.forgeListHead}>
            <strong>{listTitle}</strong>
            <button
              type="button"
              className={styles.forgeListClose}
              aria-label="Fechar lista de cards"
              onClick={() => setListSource(null)}
            >
              ✕
            </button>
          </div>
          <div className={styles.forgeSearchRow}>
            <input
              className={styles.forgeSearch}
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar card…"
              aria-label="Buscar card para melhorar"
            />
            <CardFilterPopup
              filters={filters}
              onChange={setFilters}
              defaultSort="cost"
            />
          </div>
          {listCards.length === 0 && (
            <p className={styles.forgeEmpty}>
              {search.trim()
                ? "Nenhum card encontrado. Limpe a busca ou troque o filtro."
                : "Nenhum card aqui ainda. Monte o deck no alquimista ou escolha Cards."}
            </p>
          )}
          <ul className={styles.forgeList} aria-label={`Cards de ${listTitle} para melhorar`}>
            {listCards.map((card) => {
              const percent = record[card.name]?.percent ?? 0;
              return (
                <li key={card.name}>
                  <div
                    className={`${styles.forgeCardPick} ${
                      card.name === selected.name ? styles.forgeCardPickActive : ""
                    }`}
                  >
                    <Card
                      card={card}
                      ariaLabel={`Melhorar ${card.name}`}
                      onClick={() => {
                        setSelectedName(card.name);
                        setNotice("");
                        setListSource(null);
                      }}
                    />
                    <span className={styles.forgeCardPickMeta}>
                      {percent}% aprimorado{card.devOnly ? " · DEV" : ""}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
      <div className={styles.forgeLayout}>
        <div className={styles.forgeInfo}>
              <div className={styles.forgeInfoHead}>
                <span className={styles.forgeInfoTitle}>
                  <RarityIcon rarity={selected.rarity} size={18} />
                  {selected.name}
                  <span>{RARITY_LABELS[selected.rarity]}</span>
                </span>
                <strong className={styles.forgePercent}>{state.percent}%</strong>
              </div>
              <div
                className={styles.forgeBar}
                role="progressbar"
                aria-valuenow={state.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Forja de ${selected.name} em ${state.percent} por cento`}
              >
                <span
                  className={styles.forgeBarFill}
                  style={{ width: `${state.percent}%` }}
                />
                <span
                  className={styles.forgeBarGate}
                  style={{ left: `${cap}%` }}
                  title={`Teto do alquimista: ${cap}%`}
                />
              </div>
              <p className={styles.forgeBarMeta}>
                <span>{state.percent}% aprimorado</span>
                <span>Teto do alquimista: {cap}%</span>
              </p>
              <div className={styles.forgeDetailsHead} aria-hidden="true">
                <span><SparkIcon size={15} /></span>
                <span>Base</span>
                <span>Agora</span>
              </div>
              <ul className={styles.forgeDetails} aria-label={`Valores de ${selected.name}: base e agora`}>
                {detailRows.map((row) => (
                  <li key={row.base}>
                    <span className={styles.forgeDetailIcon}><SparkIcon size={16} /></span>
                    <span>{row.base}</span>
                    <strong>{row.now}</strong>
                  </li>
                ))}
              </ul>
              {state.affixes.length > 0 && (
                <p className={styles.forgeAffixChips}>
                  <span>Afixos</span>
                  {state.affixes.map((a) => (
                    <strong key={a}><SparkIcon size={14} /> {FORGE_AFFIX_LABELS[a]}</strong>
                  ))}
                </p>
              )}

              {state.pendingAffixes > 0 ? (
                <fieldset className={styles.forgeAffixes}>
                  <legend>Escolha o afixo ganho</legend>
                  {forgeAffixOptions(base, state.affixes).map(
                    (option) => (
                      <button
                        key={option}
                        type="button"
                        className={styles.forgeAffixButton}
                        onClick={() => chooseAffix(option)}
                      >
                        <strong>{FORGE_AFFIX_LABELS[option]}</strong> —{" "}
                        {FORGE_AFFIX_DESCRIPTIONS[option]}
                      </button>
                    )
                  )}
                </fieldset>
              ) : atCap ? (
                <p className={styles.forgeLine}>
                  Esse card já está em 100% da forja.
                </p>
              ) : gated ? (
                <p className={styles.forgeLine} role="status">
                  Teto de {cap}% até o nível {humanLevel <= 10 ? 10 : 30}
                </p>
              ) : (
                <>
                  {cost && (
                    <div className={styles.forgeCost} aria-label="Custo do aprimoramento">
                      <span>Custo</span>
                      <strong><MaterialIcon size={17} /> {cost.material}× {cost.materialName}<small>você tem {economy.materials[cost.materialId] ?? 0}</small></strong>
                      <strong><CoinIcon size={17} /> {cost.coins} moedas<small>você tem {economy.coins}</small></strong>
                      {cost.jewels > 0 && (
                        <strong><JewelIcon size={17} /> {cost.jewels} joia(s)<small>você tem {economy.jewels}</small></strong>
                      )}
                    </div>
                  )}
                  <div className={styles.forgeAction}>
                    <button
                      type="button"
                      className={styles.forgeButton}
                      disabled={!affordable}
                      onClick={forge}
                    >
                      Aprimorar
                    </button>
                  </div>
                </>
              )}
              {notice && (
                <p className={styles.forgeNotice} role="status">
                  {notice}
                </p>
              )}
        </div>
        <figure className={styles.forgeFigure}>
              <div
                className={`${styles.forgeCardWrap} ${
                  rolling ? styles[`forgeQuality${rolling.quality}`] : ""
                }`}
                key={rolling?.key ?? "still"}
              >
                <Card card={selected} variant="detail" ariaLabel={`Ampliar ${selected.name}`} onClick={() => setZoom(true)} />
                {rolling && (
                  <span className={styles.forgeBurst} aria-hidden="true">
                    {Array.from({ length: 12 }, (_, i) => (
                      <span key={i} style={{ "--i": i } as React.CSSProperties} />
                    ))}
                  </span>
                )}
                {rolling && (
                  <span className={styles.forgeGainBadge}>
                    +{rolling.gain}%
                  </span>
                )}
              </div>
        </figure>

      </div>
      )}

      {zoom && (
        <CardZoom
          card={selected}
          heading={selected.name}
          meta={`${RARITY_LABELS[selected.rarity]} · ${state.percent}% aprimorado`}
          effects={detailRows.map((row) => `${row.base} → ${row.now}`)}
          onClose={() => setZoom(false)}
        >
          {state.affixes.length > 0 && (
            <p>
              Afixos: {state.affixes.map((a) => FORGE_AFFIX_LABELS[a]).join(", ")}
            </p>
          )}
        </CardZoom>
      )}
    </div>
  );
}
