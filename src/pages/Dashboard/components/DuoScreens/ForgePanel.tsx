import { useEffect, useMemo, useRef, useState } from "react";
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
  BiologicalIdentityIcon,
  CardTypeIcon,
  CoinIcon,
  CreateCardIcon,
  DeckIcon,
  ElementIcon,
  FilterIcon,
  FuseIcon,
  HammerIcon,
  JewelIcon,
  LockIcon,
  MaterialIcon,
  PeopleIcon,
  RarityIcon,
  ScrollIcon,
  SlotIcon,
  SparkIcon,
  StatIcon,
} from "../../../../ui/icons";
import HelpTip from "../../../../ui/HelpTip";
import CardShowcase, {
  CardHoverPreview,
  CardPressPreview,
  EmptyCardSlot,
  PressPreviewOverlay,
} from "../../../../ui/CardShowcase";
import { usePressPreview } from "../../../../ui/usePressPreview";
import CardZoom from "../../../../ui/CardZoom";
import {
  CardIconFilters,
  compareCardsBySort,
  defaultCardFilters,
  matchesCardFilters,
  type CardFilters,
} from "../../../../ui/CardFilterPopup";
import {
  RARITY_LABELS,
  SLOT_LABELS,
  biologicalIdentityOf,
  cardTypeLabel,
} from "../../../../ui/labels";
import { isCorruptedCard } from "../../../../core/types/CardsTypes";
import type {
  ArmorSubclass,
  BiologicalKind,
  CardRarity,
} from "../../../../core/types/CardsTypes";
import {
  CREATION,
  CREATION_PATHS_BY_TYPE,
  CREATION_PEOPLES,
  PEOPLE_LABELS_PT,
  CREATION_PATH_LABELS,
  CREATION_PIECE_TYPE_LABELS,
  biologicalIdentityText,
  creationBand,
  creationCost,
  parseScrollId,
  suggestedCreationName,
  type CreationPath,
  type CreationPieceType,
} from "../../../../core/services/CardCreation";
import {
  CRYSTAL_ELEMENTS,
  CRYSTAL_LABELS,
  MATERIALS,
  materialById,
  type MaterialDef,
} from "../../../../core/services/Economy";
import type { NexianElement, People } from "../../../../core/types/Types";
import FuseRelicsPanel from "./FuseRelicsPanel";
import styles from "./DuoScreens.module.css";

/**
 * Forge I refined (Fase 5, Humberto 25/12): improvement in
 * capacity % with luck inside a guaranteed band, gate 30/70/100
 * by alchemist level, zoom on the card with details beside it, and an animation sized by how good the roll was.
 *
 * Redesign (Humberto, 26/12): three forge actions under the
 * subtitle -- improve card, create card, fuse relics (27/12:
 * choose button, main on top, three sacrifices below, chance
 * above the try button). Improving picks a deck (or every
 * card), which opens the list showing the real cards; choosing
 * one closes the list and improves that card. Creating opens a
 * filtered scroll showcase; two columns (26/12 night redesign,
 * recipe showcase 27/12; improve showcase 27/12 night): deck
 * buttons raise the shared CardShowcase slide like battle, with
 * search/filters and no mana shown in the build; each scroll
 * reads as a recipe card
 * (icon on top, name below, needed items), selecting it flies
 * to the reserved recipe area on the left, subclass choices sit
 * on the right with their own colors/icons, and the created
 * card rises in front of where the recipe was.
 */

interface ScrollPress {
  scroll: MaterialDef;
  entry: NonNullable<ReturnType<typeof parseScrollId>>;
}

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
  onGoRelics,
  storyGuideStep = null,
  storyGuideCardChosen = false,
  onStoryGuideCardChosen,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
  /** Equipar a relíquia criada: leva à aba de relíquias. */
  onGoRelics?: () => void;
  /** Guia pós-missão 2: passo 0 destaca o botão do deck e,
   * depois de escolher o card, o botão Aprimorar. */
  storyGuideStep?: number | null;
  storyGuideCardChosen?: boolean;
  onStoryGuideCardChosen?: () => void;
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
    "improve",
  );
  // História: a forja abre só aprimorando na fase 3; Construir
  // na revanche do capítulo 2 (fase 6) e Fundir no duelo
  // inteiro (fase 7). Save antigo e DEV não fecham nada.
  const canForgeCreate = player.storyUnlocked("forgeCreate");
  const canForgeFuse = player.storyUnlocked("forgeFuse");
  // Which source list is open: a deck id, "all", or none.
  const [listSource, setListSource] = useState<string | null>(null);
  // Search + filter button live inside the card list (26/12).
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<CardFilters>(() =>
    defaultCardFilters("type"),
  );
  const [notice, setNotice] = useState("");
  const [createPath, setCreatePath] = useState<CreationPath>("weaponPhysical");
  const [createSubclass, setCreateSubclass] =
    useState<ArmorSubclass>("chestplate");
  const [createScrollId, setCreateScrollId] = useState("");
  const [scrollListOpen, setScrollListOpen] = useState(false);
  const [scrollTypeFilter, setScrollTypeFilter] = useState<
    "all" | CreationPieceType
  >("all");
  const [scrollRarityFilter, setScrollRarityFilter] = useState<
    "all" | CardRarity
  >("all");
  const [scrollKindFilter, setScrollKindFilter] = useState<
    "all" | BiologicalKind
  >("all");
  const [gauntletAttackKind, setGauntletAttackKind] = useState<
    "physical" | "elemental"
  >("physical");
  // Biological identity is the player's choice (26/12 night):
  // fragment recipe picks the people, core recipe the element,
  // hybrid recipe both. The scroll only sets type + category.
  const [createPeople, setCreatePeople] = useState<People>("drakony");
  const [createElement, setCreateElement] = useState<NexianElement>("fire");
  const [createName, setCreateName] = useState("");
  const [createdCard, setCreatedCard] = useState<NexianCard | null>(null);
  const [createdKey, setCreatedKey] = useState(0);
  const [recipeFlight, setRecipeFlight] = useState<{
    key: number;
    name: string;
    kind?: BiologicalKind;
    rarity: CardRarity;
    pieceType: CreationPieceType;
    from: { left: number; top: number; width: number; height: number };
  } | null>(null);
  const recipePanelRef = useRef<HTMLElement | null>(null);
  const recipeFlightRef = useRef<HTMLDivElement | null>(null);
  const [improveHover, setImproveHover] = useState<{
    card: NexianCard;
    left: number;
    width: number;
  } | null>(null);
  const improvePress = usePressPreview<NexianCard>();
  const scrollPress = usePressPreview<ScrollPress>();
  const [zoom, setZoom] = useState(false);
  const [createdZoom, setCreatedZoom] = useState(false);
  const [lastRoll, setLastRoll] = useState<LastRoll | null>(null);
  // Selecting a recipe flies a small copy from the showcase to
  // the reserved recipe area on the left (27/12). Decorative
  // travel only: reduced motion gets a quick fade in place.
  useEffect(() => {
    if (!recipeFlight) return;
    const clone = recipeFlightRef.current;
    const target = recipePanelRef.current;
    if (!clone || !target || typeof clone.animate !== "function") {
      const timer = window.setTimeout(() => setRecipeFlight(null), 60);
      return () => window.clearTimeout(timer);
    }
    const to = target.getBoundingClientRect();
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    )?.matches;
    const dx =
      to.left +
      to.width / 2 -
      (recipeFlight.from.left + recipeFlight.from.width / 2);
    const dy =
      to.top +
      Math.min(120, to.height / 2) -
      (recipeFlight.from.top + recipeFlight.from.height / 2);
    const animation = clone.animate(
      reduced
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { transform: "translate(0, 0) scale(1)", opacity: 1 },
            {
              transform: `translate(${dx * 0.72}px, ${dy - 34}px) scale(.82)`,
              opacity: 0.96,
              offset: 0.68,
            },
            {
              transform: `translate(${dx}px, ${dy}px) scale(.58)`,
              opacity: 0,
            },
          ],
      {
        duration: reduced ? 90 : 520,
        easing: "cubic-bezier(.22,.8,.24,1)",
        fill: "forwards",
      },
    );
    let cancelled = false;
    animation.finished
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) setRecipeFlight(null);
      });
    return () => {
      cancelled = true;
      animation.cancel();
    };
  }, [recipeFlight]);

  const selected = owned.find((c) => c.name === selectedName) ?? owned[0];
  if (!selected) {
    return (
      <div className={styles.centerInner}>
        <h3 className={styles.centerTitle}>Forja</h3>
        <p className={styles.centerNote}>
          Você ainda não tem cards para aprimorar.
        </p>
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
    applyForge(base, {
      percent: 100,
      affixes: state.affixes,
      pendingAffixes: 0,
    }),
  );
  const detailRows = effectBase
    .map((line, i) => ({
      base: line,
      now: effectNow[i] ?? line,
      full: effectFull[i] ?? line,
    }))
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
  // Busca ou filtro de ícone ativo: mostrador vazio avisa e
  // oferece limpar (Humberto, 27/12).
  const improveFilterApplied =
    search.trim() !== "" ||
    filters.type !== "all" ||
    filters.subclass !== "all" ||
    filters.rarity !== "all" ||
    filters.biologicalKind !== "all";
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
  const pickImproveCard = (card: NexianCard) => {
    // Guia da história: só conta card escolhido de um deck.
    if (storyGuideStep === 0 && listSource && listSource !== "all") {
      onStoryGuideCardChosen?.();
    }
    setSelectedName(card.name);
    setNotice("");
    setImproveHover(null);
    setListSource(null);
  };
  const openImproveHover = (card: NexianCard, rect: DOMRect) => {
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches)
      return;
    const width = Math.min(
      205,
      window.innerWidth - 16,
      (window.innerHeight - 16) * (1011 / 1600),
    );
    const left = Math.min(
      Math.max(rect.left + rect.width / 2 - width / 2, 8),
      window.innerWidth - width - 8,
    );
    setImproveHover({ card, left, width });
  };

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
        : `${FORGE_QUALITY_LABELS[result.quality]}: +${result.gain}% — ${selected.name} agora está em ${result.percent}%.`,
    );
    createPlayer(player.toProps());
  };

  const chooseAffix = (affix: ForgeAffix) => {
    if (!player.chooseForgeAffix(selected.name, affix)) return;
    setNotice(
      `Afixo ${FORGE_AFFIX_LABELS[affix]} gravado em ${selected.name}.`,
    );
    createPlayer(player.toProps());
  };

  // The scroll is the set recipe (26/12): a button opens the
  // owned-scroll list with type/rarity/category filters; choosing
  // one closes the list and shows the recipe on the left as an
  // ingredient list. Then only what the recipe leaves open is
  // chosen, in the subclass squares on the right.
  const ownedScrolls = MATERIALS.filter(
    (m) => m.family === "scroll" && (economy.materials[m.id] ?? 0) > 0,
  )
    .map((material) => ({ material, recipe: parseScrollId(material.id)! }))
    .filter((entry) => entry.recipe)
    .sort((a, b) => a.material.name.localeCompare(b.material.name, "pt-BR"));
  const filteredScrolls = ownedScrolls.filter(({ recipe: entryRecipe }) => {
    if (
      scrollTypeFilter !== "all" &&
      entryRecipe.pieceType !== scrollTypeFilter
    )
      return false;
    if (
      scrollRarityFilter !== "all" &&
      entryRecipe.rarity !== scrollRarityFilter
    )
      return false;
    if (scrollKindFilter !== "all" && entryRecipe.kind !== scrollKindFilter)
      return false;
    return true;
  });
  const chosenScroll = ownedScrolls.find(
    (entry) => entry.material.id === createScrollId,
  )?.material;
  const recipe = chosenScroll ? parseScrollId(chosenScroll.id) : null;
  const chosenPeople =
    recipe?.kind === "people" || recipe?.kind === "hybrid"
      ? createPeople
      : undefined;
  const chosenElement =
    recipe?.kind === "element" || recipe?.kind === "hybrid"
      ? createElement
      : undefined;
  const createRarity: CardRarity = recipe?.rarity ?? "common";
  const allowedPaths = recipe
    ? CREATION_PATHS_BY_TYPE[recipe.pieceType]
    : (["weaponPhysical"] as CreationPath[]);
  const effectivePath = allowedPaths.includes(createPath)
    ? createPath
    : allowedPaths[0];
  const creationOptions = {
    twoHanded: recipe?.pieceType === "two-handed-weapon",
    gauntletAttackKind,
  };
  const band = creationBand(
    effectivePath,
    createRarity,
    createSubclass,
    recipe?.kind ?? "element",
    creationOptions,
  );
  const createCost = creationCost(
    effectivePath,
    createRarity,
    createSubclass,
    chosenScroll?.id ?? "",
    recipe?.kind ?? "element",
    creationOptions,
  );
  const baseSuggestedName = suggestedCreationName(
    effectivePath,
    createRarity,
    createSubclass,
    chosenPeople,
    chosenElement,
    creationOptions,
  );
  const suggestedName = (() => {
    const taken = new Set(player.effectiveCards.map((card) => card.name));
    if (!taken.has(baseSuggestedName) && !cardByName(baseSuggestedName))
      return baseSuggestedName;
    for (let n = 2; ; n++) {
      const candidate = `${baseSuggestedName} ${n}`;
      if (!taken.has(candidate) && !cardByName(candidate)) return candidate;
    }
  })();
  const createGate = CREATION.levelGate[createRarity];
  const missingMaterials = createCost.materials.filter(
    (material) =>
      (economy.materials[material.materialId] ?? 0) < material.quantity,
  );
  const canCreate =
    !!recipe &&
    humanLevel >= createGate &&
    economy.coins >= createCost.coins &&
    missingMaterials.length === 0 &&
    (economy.materials[createCost.scrollId] ?? 0) >= 1;
  const armorSubclassLabel =
    createSubclass === "helmet"
      ? "Elmo"
      : createSubclass === "chestplate"
        ? "Peitoral"
        : createSubclass === "gauntlets"
          ? "Manoplas"
          : "Perneiras";
  // Recipe name follows the subclass choice (26/12): choosing
  // Elmo renames the recipe to "Armadura Elmo" on the left.
  const recipeName = !recipe
    ? "Sem pergaminho"
    : recipe.pieceType === "armor"
      ? `Armadura${recipe.kind ? " Biológica" : ""} ${armorSubclassLabel}`
      : recipe.pieceType === "shield"
        ? `Escudo${recipe.kind ? " Biológico" : ""}`
        : `${CREATION_PIECE_TYPE_LABELS[recipe.pieceType]}${recipe.kind ? " Biológica" : ""} ${CREATION_PATH_LABELS[effectivePath]}`;
  const recipeKindLabel = recipe?.kind
    ? recipe.kind === "people"
      ? "biológica de raça"
      : recipe.kind === "element"
        ? "biológica de elemento"
        : "biológica híbrida"
    : recipe
      ? RARITY_LABELS[recipe.rarity].toLowerCase()
      : "";
  const ingredients = recipe
    ? [
        {
          key: "scroll",
          ok: (economy.materials[createCost.scrollId] ?? 0) >= 1,
          label: `1× ${chosenScroll?.name ?? "Pergaminho de Forja"}`,
          detail: `você tem ${economy.materials[createCost.scrollId] ?? 0}`,
          icon: <ScrollIcon size={19} />,
        },
        ...createCost.materials.map((material) => {
          const ownedQty = economy.materials[material.materialId] ?? 0;
          const materialName =
            materialById(material.materialId)?.name ?? material.materialId;
          return {
            key: material.materialId,
            ok: ownedQty >= material.quantity,
            label: `${material.quantity}× ${materialName}`,
            detail:
              ownedQty >= material.quantity
                ? `você tem ${ownedQty}`
                : `você tem ${ownedQty} · faltam ${material.quantity - ownedQty}`,
            icon:
              material.role === "biologicalFragment" ? (
                <BiologicalIdentityIcon kind="people" size={19} />
              ) : material.role === "elementalCore" ? (
                <SparkIcon size={19} />
              ) : (
                <MaterialIcon size={19} />
              ),
          };
        }),
        ...(createGate > 1
          ? [
              {
                key: "level",
                ok: humanLevel >= createGate,
                label: `Alquimista Nv. ${createGate}`,
                detail: `você está no Nv. ${humanLevel}`,
                icon: <HammerIcon size={19} />,
              },
            ]
          : []),
      ]
    : [];

  const rarityClass = (rarity: CardRarity) =>
    rarity === "rare"
      ? styles.createRarityRare
      : rarity === "legendary"
        ? styles.createRarityLegendary
        : rarity === "corrupted"
          ? styles.createRarityBiological
          : styles.createRarityCommon;
  const scrollPieceIcon = (
    entryRecipe: Pick<
      NonNullable<ReturnType<typeof parseScrollId>>,
      "pieceType"
    >,
    size: number,
  ) =>
    entryRecipe.pieceType === "armor" ? (
      <SlotIcon slot="chest" size={size} />
    ) : entryRecipe.pieceType === "shield" ? (
      <SlotIcon slot="leftHand" size={size} />
    ) : (
      <CardTypeIcon
        cardType="weapon"
        twoHanded={entryRecipe.pieceType === "two-handed-weapon"}
        size={size}
      />
    );
  const scrollPreview = (
    scroll: (typeof ownedScrolls)[number]["material"],
    entryRecipe: NonNullable<ReturnType<typeof parseScrollId>>,
  ) => {
    const previewCost = creationCost(
      CREATION_PATHS_BY_TYPE[entryRecipe.pieceType][0],
      entryRecipe.rarity,
      "chestplate",
      scroll.id,
      entryRecipe.kind ?? "element",
      { twoHanded: entryRecipe.pieceType === "two-handed-weapon" },
    );
    return {
      cost: previewCost,
      gate: CREATION.levelGate[entryRecipe.rarity],
      items: previewCost.materials.map((material) => ({
        ...material,
        name: materialById(material.materialId)?.name ?? material.materialId,
        owned: economy.materials[material.materialId] ?? 0,
      })),
    };
  };

  const chooseScroll = (
    scrollId: string,
    event?: React.MouseEvent<HTMLButtonElement>,
  ) => {
    const nextRecipe = parseScrollId(scrollId);
    const source = event?.currentTarget.getBoundingClientRect();
    const scroll = ownedScrolls.find((entry) => entry.material.id === scrollId);
    if (nextRecipe && scroll && source && source.width > 0) {
      setRecipeFlight({
        key: Date.now(),
        name: scroll.material.name,
        kind: nextRecipe.kind,
        rarity: nextRecipe.rarity,
        pieceType: nextRecipe.pieceType,
        from: {
          left: source.left,
          top: source.top,
          width: source.width,
          height: source.height,
        },
      });
    }
    setCreateScrollId(scrollId);
    setScrollListOpen(false);
    setCreatedCard(null);
    setNotice("");
    if (nextRecipe)
      setCreatePath(CREATION_PATHS_BY_TYPE[nextRecipe.pieceType][0]);
  };
  const create = () => {
    const result = player.createCard(
      {
        path: effectivePath,
        rarity: createRarity,
        armorSubclass: createSubclass,
        scrollId: chosenScroll?.id,
        kind: recipe?.kind,
        people: chosenPeople,
        element: chosenElement,
        twoHanded: creationOptions.twoHanded,
        gauntletAttackKind,
        name: createName.trim() || suggestedName,
      },
      humanLevel,
    );
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setCreatedCard(result.card);
    setCreatedKey(Date.now());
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
          de uma faixa garantida — a sorte decide se foi boa ou perfeita, nunca
          perdida. Seu alquimista (Nv. {humanLevel}) alcança {cap}%
          {nextCapacityLevel(humanLevel)
            ? `; no nível ${nextCapacityLevel(humanLevel)} o teto sobe`
            : ""}
          . Aos 50% e 100% o card ganha um afixo à sua escolha. Lendária e
          biológica pedem joias perto do teto. Construir usa o pergaminho da
          receita: os ingredientes ficam à esquerda com selo de verificado ou X
          vermelho, e o valor por último. Biológica: pergaminho só do tipo e da
          receita — Fragmento Biológico escolhe a raça, Núcleo Elementar o
          elemento, os dois a híbrida, sempre junto do material normal. Fundir
          relíquias: o círculo do centro escolhe a principal, os três
          círculos de baixo escolhem os sacrifícios — qualquer relíquia da
          mesma raridade serve. Cada relíquia tem valores e grau próprios
          (I, II ou III); ao subir, a principal mantém a família e rerola
          os atributos na nova faixa, com porcentagem a partir da
          lendária. Chance escrita acima do botão — comum para rara 85%,
          rara para lendária 50%, lendária para Legado você escolhe: tentar
          sem joia com 30% ou garantir com 3 joias. Equipada não
          sacrifica.
        </HelpTip>
      </div>
      <p className={styles.centerNote}>
        Aprimore, construa e funda · teto do alquimista {cap}%
      </p>

      <div
        className={styles.forgeActions}
        role="group"
        aria-label="Ações da forja"
      >
        <button
          type="button"
          className={`${styles.forgeActionButton} ${action === "improve" ? styles.forgeActionActive : ""}`}
          aria-pressed={action === "improve"}
          onClick={() => setAction("improve")}
        >
          <HammerIcon size={20} />
          Aprimorar
        </button>
        <button
          type="button"
          disabled={!canForgeCreate}
          title={canForgeCreate ? undefined : "Abre na fase 6 da história"}
          className={`${styles.forgeActionButton} ${action === "create" ? styles.forgeActionActive : ""}`}
          aria-pressed={action === "create"}
          onClick={() => setAction("create")}
        >
          {canForgeCreate ? <CreateCardIcon size={20} /> : <LockIcon size={20} />}
          Construir
        </button>
        <button
          type="button"
          disabled={!canForgeFuse}
          title={canForgeFuse ? undefined : "Abre na fase 7 da história"}
          className={`${styles.forgeActionButton} ${action === "fuse" ? styles.forgeActionActive : ""}`}
          aria-pressed={action === "fuse"}
          onClick={() => setAction("fuse")}
        >
          {canForgeFuse ? <FuseIcon size={20} /> : <LockIcon size={20} />}
          Fundir
        </button>
      </div>

      {action === "improve" && (
        <div
          className={styles.forgeSources}
          role="group"
          aria-label="Escolher de onde vem o card"
        >
          {decks.map((deck) => {
            const isActiveDeck = deck.id === player.activeDeckId;
            return (
              <button
                key={deck.id}
                type="button"
                className={`${styles.forgeSourceButton} ${listSource === deck.id ? styles.forgeSourceActive : ""} ${isActiveDeck ? styles.forgeSourceDeckActive : ""} ${storyGuideStep === 0 && !storyGuideCardChosen && isActiveDeck ? styles.guideHighlight : ""}`}
                data-guide-highlight={
                  storyGuideStep === 0 && !storyGuideCardChosen && isActiveDeck
                    ? "deck"
                    : undefined
                }
                aria-pressed={listSource === deck.id}
                aria-label={
                  isActiveDeck
                    ? `${deckLabel(deck)}, deck ativo em batalha`
                    : deckLabel(deck)
                }
                title={isActiveDeck ? "Deck ativo em batalha" : undefined}
                onClick={() =>
                  setListSource(listSource === deck.id ? null : deck.id)
                }
              >
                {isActiveDeck && (
                  <span
                    className={styles.activeDeckIcon}
                    data-active-deck-icon={deck.id}
                    aria-hidden="true"
                  >
                    <DeckIcon size={15} />
                  </span>
                )}
                {deckLabel(deck)}
                <span>{deck.cards.length} cards</span>
              </button>
            );
          })}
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
        <FuseRelicsPanel player={player} createPlayer={createPlayer} onGoRelics={onGoRelics} />
      ) : action === "create" ? (
        <div className={styles.createWrap}>
          {scrollListOpen && (
            <CardShowcase
              title="Receitas"
              subtitle={`${ownedScrolls.reduce(
                (sum, entry) =>
                  sum + (economy.materials[entry.material.id] ?? 0),
                0,
              )} pergaminhos na bolsa · clique escolhe · segure p/ detalhes`}
              ariaLabel="Lista de pergaminhos"
              closeLabel="Fechar mostrador de receitas"
              onClose={() => setScrollListOpen(false)}
              navPrevLabel="Receitas anteriores"
              navNextLabel="Próximas receitas"
              listLabel="Mostrador de receitas"
              filters={
                <div className={styles.createScrollFilters}>
                  <label>
                    <FilterIcon size={15} /> Tipo
                    <select
                      aria-label="Filtro de tipo do pergaminho"
                      value={scrollTypeFilter}
                      onChange={(e) =>
                        setScrollTypeFilter(
                          e.target.value as "all" | CreationPieceType,
                        )
                      }
                    >
                      <option value="all">Todos</option>
                      <option value="weapon">Arma</option>
                      <option value="two-handed-weapon">
                        Arma de duas mãos
                      </option>
                      <option value="shield">Escudo</option>
                      <option value="armor">Armadura</option>
                    </select>
                  </label>
                  <label>
                    Raridade
                    <select
                      aria-label="Filtro de raridade do pergaminho"
                      value={scrollRarityFilter}
                      onChange={(e) =>
                        setScrollRarityFilter(
                          e.target.value as "all" | CardRarity,
                        )
                      }
                    >
                      <option value="all">Todas</option>
                      <option value="common">Comum</option>
                      <option value="rare">Rara</option>
                      <option value="legendary">Lendária</option>
                      <option value="corrupted">Biológica</option>
                    </select>
                  </label>
                  <label>
                    Categoria
                    <select
                      aria-label="Filtro de categoria do pergaminho"
                      value={scrollKindFilter}
                      onChange={(e) =>
                        setScrollKindFilter(
                          e.target.value as "all" | BiologicalKind,
                        )
                      }
                    >
                      <option value="all">Todas</option>
                      <option value="people">Raça</option>
                      <option value="element">Elemento</option>
                      <option value="hybrid">Híbrida</option>
                    </select>
                  </label>
                </div>
              }
              empty={
                filteredScrolls.length === 0 ? (
                  <EmptyCardSlot
                    icon="scroll"
                    label={
                      ownedScrolls.length === 0
                        ? "Sem pergaminho"
                        : "Nada nesse filtro"
                    }
                    onClearFilters={
                      ownedScrolls.length === 0
                        ? undefined
                        : () => {
                            setScrollTypeFilter("all");
                            setScrollRarityFilter("all");
                            setScrollKindFilter("all");
                          }
                    }
                  />
                ) : undefined
              }
            >
                      {filteredScrolls.map(
                        ({ material: scroll, recipe: entry }) => {
                          const preview = scrollPreview(scroll, entry);
                          const kindLabel = entry.kind
                            ? entry.kind === "people"
                              ? "raça"
                              : entry.kind === "element"
                                ? "elemento"
                                : "híbrida"
                            : RARITY_LABELS[entry.rarity].toLowerCase();
                          return (
                            <li key={scroll.id}>
                              <button
                                type="button"
                                className={`${styles.createScrollItem} ${rarityClass(entry.rarity)} ${
                                  chosenScroll?.id === scroll.id
                                    ? styles.createScrollItemActive
                                    : ""
                                }`}
                                aria-pressed={chosenScroll?.id === scroll.id}
                                aria-label={`Usar receita ${scroll.name}`}
                                {...scrollPress.pressHandlers({
                                  scroll,
                                  entry,
                                })}
                                onClick={(event) => {
                                  if (scrollPress.consumePressClick())
                                    return;
                                  chooseScroll(scroll.id, event);
                                }}
                              >
                                <span className={styles.createScrollCount}>
                                  ×{economy.materials[scroll.id] ?? 0}
                                </span>
                                <span className={styles.createScrollItemIcon}>
                                  {scrollPieceIcon(entry, 34)}
                                  {entry.kind && (
                                    <span
                                      className={styles.createScrollKindBadge}
                                    >
                                      <BiologicalIdentityIcon
                                        kind={entry.kind}
                                        size={17}
                                      />
                                    </span>
                                  )}
                                </span>
                                <span className={styles.createScrollItemText}>
                                  <strong>{scroll.name}</strong>
                                  <small>
                                    {
                                      CREATION_PIECE_TYPE_LABELS[
                                        entry.pieceType
                                      ]
                                    }{" "}
                                    · {kindLabel}
                                    {preview.gate > 1
                                      ? ` · Nv. ${preview.gate}`
                                      : ""}
                                  </small>
                                </span>
                                <span
                                  className={styles.createScrollNeeds}
                                  aria-label={`Itens necessários para ${scroll.name}`}
                                >
                                  {preview.items.map((item) => (
                                    <span
                                      key={item.materialId}
                                      className={
                                        item.owned >= item.quantity
                                          ? styles.createScrollNeedOk
                                          : styles.createScrollNeedMissing
                                      }
                                    >
                                      {item.role === "biologicalFragment" ? (
                                        <BiologicalIdentityIcon
                                          kind="people"
                                          size={15}
                                        />
                                      ) : item.role === "elementalCore" ? (
                                        <SparkIcon size={15} />
                                      ) : (
                                        <MaterialIcon size={15} />
                                      )}
                                      {item.quantity}× {item.name}
                                      <b>
                                        {item.owned >= item.quantity
                                          ? "✓"
                                          : "✕"}
                                      </b>
                                    </span>
                                  ))}
                                  <span
                                    className={
                                      economy.coins >= preview.cost.coins
                                        ? styles.createScrollNeedOk
                                        : styles.createScrollNeedMissing
                                    }
                                  >
                                    <CoinIcon size={15} />
                                    {preview.cost.coins} moedas
                                    <b>
                                      {economy.coins >= preview.cost.coins
                                        ? "✓"
                                        : "✕"}
                                    </b>
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        },
                      )}
            </CardShowcase>
          )}


          {scrollPress.pressItem &&
            (() => {
              const { scroll, entry } = scrollPress.pressItem;
              const preview = scrollPreview(scroll, entry);
              const kindLabel = entry.kind
                ? entry.kind === "people"
                  ? "raça"
                  : entry.kind === "element"
                    ? "elemento"
                    : "híbrida"
                : RARITY_LABELS[entry.rarity].toLowerCase();
              return (
                <PressPreviewOverlay label={`Detalhes de ${scroll.name}`}>
                  <div
                    className={`${styles.createScrollItem} ${styles.createScrollPress} ${rarityClass(entry.rarity)}`}
                  >
                    <span className={styles.createScrollCount}>
                      ×{economy.materials[scroll.id] ?? 0}
                    </span>
                    <span className={styles.createScrollItemIcon}>
                      {scrollPieceIcon(entry, 44)}
                      {entry.kind && (
                        <span className={styles.createScrollKindBadge}>
                          <BiologicalIdentityIcon kind={entry.kind} size={20} />
                        </span>
                      )}
                    </span>
                    <span className={styles.createScrollItemText}>
                      <strong>{scroll.name}</strong>
                      <small>
                        {CREATION_PIECE_TYPE_LABELS[entry.pieceType]} ·{" "}
                        {kindLabel}
                        {preview.gate > 1 ? ` · Nv. ${preview.gate}` : ""}
                      </small>
                    </span>
                    <span
                      className={styles.createScrollNeeds}
                      aria-label={`Itens necessários para ${scroll.name}`}
                    >
                      {preview.items.map((item) => (
                        <span
                          key={item.materialId}
                          className={
                            item.owned >= item.quantity
                              ? styles.createScrollNeedOk
                              : styles.createScrollNeedMissing
                          }
                        >
                          {item.role === "biologicalFragment" ? (
                            <BiologicalIdentityIcon kind="people" size={15} />
                          ) : item.role === "elementalCore" ? (
                            <SparkIcon size={15} />
                          ) : (
                            <MaterialIcon size={15} />
                          )}
                          {item.quantity}× {item.name}
                          <b>{item.owned >= item.quantity ? "✓" : "✕"}</b>
                        </span>
                      ))}
                      <span
                        className={
                          economy.coins >= preview.cost.coins
                            ? styles.createScrollNeedOk
                            : styles.createScrollNeedMissing
                        }
                      >
                        <CoinIcon size={15} />
                        {preview.cost.coins} moedas
                        <b>
                          {economy.coins >= preview.cost.coins ? "✓" : "✕"}
                        </b>
                      </span>
                    </span>
                  </div>
                </PressPreviewOverlay>
              );
            })()}
          <div className={styles.createLayout}>
            <section
              ref={recipePanelRef}
              key={createScrollId || "sem-receita"}
              className={`${styles.createRecipePanel} ${recipe ? rarityClass(recipe.rarity) : ""} ${recipe ? styles.createRecipeArriving : ""}`}
              aria-label="Receita de criação"
            >
              <button
                type="button"
                className={styles.createRecipeHead}
                aria-expanded={scrollListOpen}
                aria-label={recipe ? "Trocar receita" : "Selecionar receita"}
                onClick={() => setScrollListOpen(!scrollListOpen)}
              >
                <span className={styles.createRecipeIcon}>
                  {!recipe ? (
                    <ScrollIcon size={34} />
                  ) : recipe.pieceType === "armor" ? (
                    <SlotIcon
                      slot={
                        createSubclass === "helmet"
                          ? "head"
                          : createSubclass === "chestplate"
                            ? "chest"
                            : createSubclass === "gauntlets"
                              ? "arms"
                              : "legs"
                      }
                      size={38}
                    />
                  ) : recipe.pieceType === "shield" ? (
                    <SlotIcon slot="leftHand" size={38} />
                  ) : (
                    <CardTypeIcon
                      cardType="weapon"
                      twoHanded={recipe.pieceType === "two-handed-weapon"}
                      size={40}
                    />
                  )}
                </span>
                <span className={styles.createRecipeTitle}>
                  <strong>{recipeName}</strong>
                  <small>
                    {recipe
                      ? `Tipo: ${CREATION_PIECE_TYPE_LABELS[recipe.pieceType]} · ${recipeKindLabel}`
                      : "Tipo: — · toque para escolher"}
                  </small>
                  {recipe?.kind && (
                    <small className={styles.createRecipeIdentity}>
                      {chosenPeople && (
                        <PeopleIcon people={chosenPeople} size={15} />
                      )}
                      {chosenElement && (
                        <ElementIcon element={chosenElement} size={15} />
                      )}
                      {chosenPeople ? PEOPLE_LABELS_PT[chosenPeople] : ""}
                      {chosenPeople && chosenElement ? " de " : ""}
                      {chosenElement ? CRYSTAL_LABELS[chosenElement] : ""}
                    </small>
                  )}
                </span>
                <span className={styles.createRecipeSwap}>
                  <ScrollIcon size={15} />
                  {recipe ? "Trocar receita" : "Escolher receita"}
                  <small>
                    {ownedScrolls.reduce(
                      (sum, entry) =>
                        sum + (economy.materials[entry.material.id] ?? 0),
                      0,
                    )}{" "}
                    na bolsa
                  </small>
                </span>
              </button>

              {recipe ? (
                <>
                  <p className={styles.forgeLine} aria-label="Faixa do efeito">
                    Faixa: <strong>{band.label}</strong>
                  </p>
                  {recipe.kind && (
                    <p
                      className={styles.forgeLine}
                      aria-label="Habilidade biológica"
                    >
                      {biologicalIdentityText(
                        recipe.kind,
                        chosenPeople,
                        chosenElement,
                      )}
                    </p>
                  )}
                  <ul
                    className={styles.createIngredients}
                    aria-label="Materiais necessários"
                  >
                    {ingredients.map((ingredient) => (
                      <li
                        key={ingredient.key}
                        className={
                          ingredient.ok
                            ? styles.createIngredientOk
                            : styles.createIngredientMissing
                        }
                      >
                        <span
                          className={styles.createIngredientSeal}
                          aria-label={ingredient.ok ? "verificado" : "faltando"}
                        >
                          {ingredient.ok ? "✓" : "✕"}
                        </span>
                        <span className={styles.createIngredientIcon}>
                          {ingredient.icon}
                        </span>
                        <span className={styles.createIngredientText}>
                          <strong>{ingredient.label}</strong>
                          <small>{ingredient.detail}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div
                    className={`${styles.createValue} ${
                      economy.coins >= createCost.coins
                        ? styles.createIngredientOk
                        : styles.createIngredientMissing
                    }`}
                    aria-label="Valor para criar"
                  >
                    <span
                      className={styles.createIngredientSeal}
                      aria-label={
                        economy.coins >= createCost.coins
                          ? "verificado"
                          : "faltando"
                      }
                    >
                      {economy.coins >= createCost.coins ? "✓" : "✕"}
                    </span>
                    <span className={styles.createIngredientIcon}>
                      <CoinIcon size={19} />
                    </span>
                    <span className={styles.createIngredientText}>
                      <strong>
                        Valor para criar: {createCost.coins} moedas
                      </strong>
                      <small>
                        você tem {economy.coins}
                        {economy.coins < createCost.coins
                          ? ` · faltam ${createCost.coins - economy.coins}`
                          : ""}
                      </small>
                    </span>
                  </div>
                </>
              ) : (
                <p className={styles.forgeLine}>
                  Toque na receita para abrir o mostrador: tipo e raridade vêm
                  setados; na biológica você escolhe raça, elemento ou os dois
                  conforme a receita. Os ingredientes aparecem aqui.
                </p>
              )}
              {createdCard && (
                <div
                  key={createdKey}
                  className={styles.createCreatedOverlay}
                  aria-label={`Card criado ${createdCard.name}`}
                >
                  <figure className={styles.createCreatedFigure}>
                    <Card
                      card={createdCard}
                      variant="detail"
                      ariaLabel={`Ampliar ${createdCard.name}`}
                      onClick={() => setCreatedZoom(true)}
                    />
                  </figure>
                  <button
                    type="button"
                    className={styles.createCreatedClose}
                    aria-label="Fechar card criado"
                    onClick={() => setCreatedCard(null)}
                  >
                    ✕
                  </button>
                </div>
              )}
            </section>

            <section
              className={styles.createChoicesPanel}
              aria-label="Escolhas da peça"
            >
              {!recipe ? (
                <p className={styles.forgeLine}>
                  As subclasses aparecem aqui depois da receita.
                </p>
              ) : (
                <>
                  {(recipe.pieceType === "weapon" ||
                    recipe.pieceType === "two-handed-weapon") && (
                    <div className={styles.createChoiceGroup}>
                      <h4 className={styles.createChoiceGroupTitle}>
                        Ataque da arma
                      </h4>
                      <div
                        className={`${styles.createChoiceGrid} ${styles.createChoiceGrid3}`}
                        role="group"
                        aria-label="Ataque da arma"
                      >
                        {allowedPaths.map((path) => (
                          <button
                            key={path}
                            type="button"
                            className={`${styles.createChoiceButton} ${
                              effectivePath === path
                                ? styles.createChoiceActive
                                : ""
                            }`}
                            aria-pressed={effectivePath === path}
                            data-tone={
                              path === "weaponHybrid"
                                ? "hybrid"
                                : path === "weaponElemental"
                                  ? "elemental"
                                  : "physical"
                            }
                            onClick={() => setCreatePath(path)}
                          >
                            {path === "weaponHybrid" ? (
                              <span className={styles.createChoiceIcons}>
                                <StatIcon stat="physicalAtk" size={20} />
                                <StatIcon stat="elementalAtk" size={20} />
                              </span>
                            ) : (
                              <StatIcon
                                stat={
                                  path === "weaponElemental"
                                    ? "elementalAtk"
                                    : "physicalAtk"
                                }
                                size={24}
                              />
                            )}
                            {CREATION_PATH_LABELS[path]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {recipe.pieceType === "armor" && (
                    <>
                      <div className={styles.createChoiceGroup}>
                        <h4 className={styles.createChoiceGroupTitle}>
                          Peça de armadura
                        </h4>
                        <div
                          className={styles.createChoiceGrid}
                          role="group"
                          aria-label="Peça de armadura"
                        >
                          {(
                            [
                              ["helmet", "Elmo", "head"],
                              ["chestplate", "Peitoral", "chest"],
                              ["gauntlets", "Manoplas", "arms"],
                              ["greaves", "Perneiras", "legs"],
                            ] as [
                              ArmorSubclass,
                              string,
                              "head" | "chest" | "arms" | "legs",
                            ][]
                          ).map(([sub, label, slot]) => (
                            <button
                              key={sub}
                              type="button"
                              className={`${styles.createChoiceButton} ${
                                createSubclass === sub
                                  ? styles.createChoiceActive
                                  : ""
                              }`}
                              aria-pressed={createSubclass === sub}
                              data-tone={sub}
                              onClick={() => setCreateSubclass(sub)}
                            >
                              <SlotIcon slot={slot} size={30} />
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {createSubclass === "gauntlets" && (
                        <div className={styles.createChoiceGroup}>
                          <h4 className={styles.createChoiceGroupTitle}>
                            Ataque das manoplas
                          </h4>
                          <div
                            className={styles.createChoiceGrid}
                            role="group"
                            aria-label="Ataque das manoplas"
                          >
                            {(
                              [
                                ["physical", "Ataque físico", "physicalAtk"],
                                [
                                  "elemental",
                                  "Ataque elemental",
                                  "elementalAtk",
                                ],
                              ] as const
                            ).map(([kind, label, stat]) => (
                              <button
                                key={kind}
                                type="button"
                                className={`${styles.createChoiceButton} ${
                                  gauntletAttackKind === kind
                                    ? styles.createChoiceActive
                                    : ""
                                }`}
                                aria-pressed={gauntletAttackKind === kind}
                                data-tone={kind}
                                onClick={() => setGauntletAttackKind(kind)}
                              >
                                <StatIcon stat={stat} size={22} />
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  {recipe.pieceType === "shield" && (
                    <p className={styles.forgeLine}>
                      <SlotIcon slot="leftHand" size={20} /> Escudo · só pool de
                      resistência
                    </p>
                  )}
                  {(recipe.kind === "people" || recipe.kind === "hybrid") && (
                    <div className={styles.createChoiceGroup}>
                      <h4 className={styles.createChoiceGroupTitle}>Raça</h4>
                      <div
                        className={`${styles.createChoiceGrid} ${styles.createChoiceGrid3} ${styles.createIdentityGrid}`}
                        role="group"
                        aria-label="Raça da peça biológica"
                      >
                        {CREATION_PEOPLES.map((people) => (
                          <button
                            key={people}
                            type="button"
                            className={`${styles.createChoiceButton} ${
                              createPeople === people
                                ? styles.createChoiceActive
                                : ""
                            }`}
                            aria-pressed={createPeople === people}
                            data-people={people}
                            onClick={() => setCreatePeople(people)}
                          >
                            <PeopleIcon people={people} size={22} />
                            {PEOPLE_LABELS_PT[people]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {(recipe.kind === "element" || recipe.kind === "hybrid") && (
                    <div className={styles.createChoiceGroup}>
                      <h4 className={styles.createChoiceGroupTitle}>
                        Elemento
                      </h4>
                      <div
                        className={`${styles.createChoiceGrid} ${styles.createChoiceGrid3} ${styles.createIdentityGrid}`}
                        role="group"
                        aria-label="Elemento da peça biológica"
                      >
                        {CRYSTAL_ELEMENTS.map((element) => (
                          <button
                            key={element}
                            type="button"
                            className={`${styles.createChoiceButton} ${
                              createElement === element
                                ? styles.createChoiceActive
                                : ""
                            }`}
                            aria-pressed={createElement === element}
                            data-element={element}
                            onClick={() => setCreateElement(element)}
                          >
                            <ElementIcon element={element} size={22} />
                            {CRYSTAL_LABELS[element]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <input
                    className={styles.forgeSearch}
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    placeholder={suggestedName}
                    aria-label="Nome da peça criada"
                    maxLength={40}
                  />
                </>
              )}
              <button
                type="button"
                className={styles.forgeButton}
                disabled={!canCreate}
                onClick={create}
              >
                Construir
              </button>
            </section>
          </div>

          {recipeFlight && (
            <div
              key={recipeFlight.key}
              ref={recipeFlightRef}
              className={`${styles.createRecipeFlight} ${rarityClass(recipeFlight.rarity)}`}
              style={{
                left: recipeFlight.from.left,
                top: recipeFlight.from.top,
                width: recipeFlight.from.width,
                minHeight: recipeFlight.from.height,
              }}
              aria-hidden="true"
            >
              <span className={styles.createScrollItemIcon}>
                {scrollPieceIcon({ pieceType: recipeFlight.pieceType }, 34)}
                {recipeFlight.kind && (
                  <span className={styles.createScrollKindBadge}>
                    <BiologicalIdentityIcon
                      kind={recipeFlight.kind}
                      size={17}
                    />
                  </span>
                )}
              </span>
              <strong>{recipeFlight.name}</strong>
            </div>
          )}

          {notice && (
            <p className={styles.forgeNotice} role="status">
              {notice}
            </p>
          )}
        </div>
      ) : (
        <>
        <div className={styles.forgeLayout}>
          <div className={styles.forgeInfo}>
            <div className={styles.forgeInfoHead}>
              <span className={styles.forgeInfoTitle}>
                <RarityIcon rarity={selected.rarity} size={18} />
                {isCorruptedCard(selected) && (
                  <BiologicalIdentityIcon
                    people={biologicalIdentityOf(selected).people}
                    element={biologicalIdentityOf(selected).element}
                    kind={biologicalIdentityOf(selected).kind}
                    size={18}
                  />
                )}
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
              <span>
                <SparkIcon size={15} />
              </span>
              <span>Base</span>
              <span>Agora</span>
            </div>
            <ul
              className={styles.forgeDetails}
              aria-label={`Valores de ${selected.name}: base e agora`}
            >
              {detailRows.map((row) => (
                <li key={row.base}>
                  <span className={styles.forgeDetailIcon}>
                    <SparkIcon size={16} />
                  </span>
                  <span>{row.base}</span>
                  <strong>{row.now}</strong>
                </li>
              ))}
            </ul>
            {state.affixes.length > 0 && (
              <p className={styles.forgeAffixChips}>
                <span>Afixos</span>
                {state.affixes.map((a) => (
                  <strong key={a}>
                    <SparkIcon size={14} /> {FORGE_AFFIX_LABELS[a]}
                  </strong>
                ))}
              </p>
            )}

            {state.pendingAffixes > 0 ? (
              <fieldset className={styles.forgeAffixes}>
                <legend>Escolha o afixo ganho</legend>
                {forgeAffixOptions(base, state.affixes).map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={styles.forgeAffixButton}
                    onClick={() => chooseAffix(option)}
                  >
                    <strong>{FORGE_AFFIX_LABELS[option]}</strong> —{" "}
                    {FORGE_AFFIX_DESCRIPTIONS[option]}
                  </button>
                ))}
              </fieldset>
            ) : atCap ? (
              <p className={styles.forgeLine}>
                Esse card já está em 100% da forja.
              </p>
            ) : gated ? (
              <p className={styles.forgeLine} role="status">
                Teto de {cap}% até o nível {humanLevel <= 10 ? 10 : 30}
              </p>
            ) : null}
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
              {/* Indicador de mana sempre no card: selecionado,
                  mostrador, hover e toque (Humberto, 27/12). */}
              <Card
                card={selected}
                variant="detail"
                ariaLabel={`Ampliar ${selected.name}`}
                onClick={() => setZoom(true)}
              />
              {rolling && (
                <span className={styles.forgeBurst} aria-hidden="true">
                  {Array.from({ length: 12 }, (_, i) => (
                    <span key={i} style={{ "--i": i } as React.CSSProperties} />
                  ))}
                </span>
              )}
              {rolling && (
                <span className={styles.forgeGainBadge}>+{rolling.gain}%</span>
              )}
            </div>
            {/* Custo e botão abaixo do card (Humberto, 31/12):
                novato acha o Aprimorar sem caçar na coluna. */}
            {state.pendingAffixes === 0 && !atCap && !gated && (
              <div className={styles.forgeBelowCard} data-forge-below-card="">

                {cost && (
                  <div
                    className={styles.forgeCost}
                    aria-label="Custo do aprimoramento"
                  >
                    <span>Custo</span>
                    {cost.materials.map((material) => (
                      <strong key={material.materialId}>
                        <MaterialIcon size={17} /> {material.quantity}×{" "}
                        {material.materialName}
                        <small>
                          você tem {economy.materials[material.materialId] ?? 0}
                        </small>
                      </strong>
                    ))}
                    <strong>
                      <CoinIcon size={17} /> {cost.coins} moedas
                      <small>você tem {economy.coins}</small>
                    </strong>
                    {cost.jewels > 0 && (
                      <strong>
                        <JewelIcon size={17} /> {cost.jewels} joia(s)
                        <small>você tem {economy.jewels}</small>
                      </strong>
                    )}
                  </div>
                )}
                <div className={styles.forgeAction}>
                  <button
                    type="button"
                    className={`${styles.forgeButton} ${storyGuideStep === 0 && storyGuideCardChosen ? styles.guideHighlight : ""}`}
                    data-guide-highlight={
                      storyGuideStep === 0 && storyGuideCardChosen
                        ? "improve"
                        : undefined
                    }
                    disabled={!affordable}
                    onClick={forge}
                  >
                    Aprimorar
                  </button>
                </div>
                            </div>
            )}
          </figure>
        </div>
          {listSource && (
            <CardShowcase
              title={listTitle}
              subtitle={`${listCards.length} cards · clique escolhe · segure p/ detalhes`}
              ariaLabel={`Cards de ${listTitle} para melhorar`}
              closeLabel="Fechar mostrador de cards"
              onClose={() => {
                setImproveHover(null);
                setListSource(null);
              }}
              listLabel={`Cards de ${listTitle} para melhorar`}
              filters={
                <>
                  <input
                    className={styles.forgeSearch}
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar card…"
                    aria-label="Buscar card para melhorar"
                  />
                  <CardIconFilters
                    filters={filters}
                    onChange={setFilters}
                  />
                </>
              }
              empty={
                listCards.length === 0 ? (
                  <EmptyCardSlot
                    label={
                      improveFilterApplied
                        ? "Nenhum card"
                        : "Sem cards aqui"
                    }
                    onClearFilters={
                      improveFilterApplied
                        ? () => {
                            setSearch("");
                            setFilters(defaultCardFilters("type"));
                          }
                        : undefined
                    }
                  />
                ) : undefined
              }
            >
              {listCards.map((card) => {
                const percent = record[card.name]?.percent ?? 0;
                return (
                  <li key={card.name}>
                    <button
                      type="button"
                      data-card-name={card.name}
                      className={`${styles.forgeShowcaseCard} ${
                        card.name === selected.name
                          ? styles.forgeShowcaseCardActive
                          : ""
                      }`}
                      aria-label={`Melhorar ${card.name}`}
                      aria-pressed={card.name === selected.name}
                      onMouseEnter={(event) =>
                        openImproveHover(
                          card,
                          event.currentTarget.getBoundingClientRect(),
                        )
                      }
                      onMouseLeave={() => setImproveHover(null)}
                      {...improvePress.pressHandlers(card)}
                      onClick={() => {
                        if (improvePress.consumePressClick()) return;
                        pickImproveCard(card);
                      }}
                    >
                      <Card card={card} variant="plain" />
                      <span className={styles.forgeCardPickMeta}>
                        {percent}% aprimorado{card.devOnly ? " · DEV" : ""}
                      </span>
                    </button>
                  </li>
                );
              })}
            </CardShowcase>
          )}
          {improveHover && (
            <CardHoverPreview
              card={improveHover.card}
              left={improveHover.left}
              width={improveHover.width}
            />
          )}
          {improvePress.pressItem && (
            <CardPressPreview
              card={improvePress.pressItem}
              reason={`${record[improvePress.pressItem.name]?.percent ?? 0}% aprimorado`}
            />
          )}
        </>

      )}

      {createdZoom && createdCard && (
        <CardZoom
          card={createdCard}
          heading={createdCard.name}
          meta={`${cardTypeLabel(createdCard)} · ${RARITY_LABELS[createdCard.rarity]} · ${SLOT_LABELS[createdCard.slot]}${createdCard.twoHanded ? " · duas mãos" : ""}`}
          effects={forgeEffectLines(createdCard)}
          onClose={() => setCreatedZoom(false)}
        />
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
              Afixos:{" "}
              {state.affixes.map((a) => FORGE_AFFIX_LABELS[a]).join(", ")}
            </p>
          )}
        </CardZoom>
      )}
    </div>
  );
}
