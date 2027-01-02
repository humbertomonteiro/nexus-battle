import { Nexians } from "../../data/NexiansData";
import { ALL_CARDS, cardByName, starterCards } from "../../data/NexianCards";
import { MAX_DECK_CARDS, normalizeDecks } from "../entities/Player";
import {
  normalizeHumanGender,
  normalizeHumanStatPoints,
} from "../entities/Human";
import { normalizeEconomy } from "./Economy";
import { normalizeCardForge } from "./Forge";
import { normalizeRelics } from "./Relics";
import { normalizeAttributeTraining } from "./AttributeTraining";
import { normalizeSkillKit } from "./Skills";
import { normalizeSupportSquad } from "./SupportSquad";
import type { NexianCard } from "../types/CardsTypes";
import {
  CREATION,
  biologicalKindOf,
  forgeCreatedCard,
  type CreationPath,
} from "./CardCreation";
import type { NexianProps } from "../types/NexianTypes";
import { IGNIS_EVOLUTION_VERSION } from "./NexianEvolution";

/**
 * Graceful migration of pre-canon saves (Etapa 2.1): old races/elements,
 * Kryon in the squad, damage/heal cards and unique-skill fields must
 * never break the app. Nexians are refreshed from the canon template
 * (keeping level/exp/stage/stats); Kryon becomes Ignis keeping its
 * progression. Cards are refreshed by mapped name; unknown cards drop.
 */

const CARD_NAME_MAP: Record<string, string> = {
  "Raio Laser": "Lente de Mira",
  "Ataque pesado": "Núcleo de Massa",
  "Energia Cortante": "Garras Armazenadas",
  "Veneno Sombrio": "Lâmina Afiada Armazenada",
  "Cura Sinergica": "Sincronia Vital",
  "Cura Sinérgica": "Sincronia Vital",
  "Bênção da Floresta": "Peitoral de Raízes",
  "Poção de Regeneração": "Colete de Suporte Vital",
  "Tempestade Elétrica": "Botas de Impulso",
  "Raio Fulminante": "Maça de Impacto Armazenada",
  "Canhão de Protons": "Núcleo de Sobrecarga",
  "Fortaleza de cura": "Fortaleza Armazenada",
  "Sismo Devastador": "Armadura de Âncora",
  "Explosão Ígnea": "Lâmina de Forja",
  "Elixir da Vida Eterna": "Casulo de Emergência",
  "Amplificador elemental": "Amplificador de Impacto",
  // Card reorganization (22/12): renamed/removed cards land on the
  // closest living equivalent so collections never lose a card.
  "Lente de Mira Armazenada": "Lente de Mira",
  "Núcleo de Massa": "Machado de Guerra",
  "Garras Armazenadas": "Garra Dilaceradora",
  "Lâmina Afiada Armazenada": "Lâmina Afiada",
  "Manoplas de Ataque": "Manoplas de Ferro",
  "Amplificador de Impacto": "Coroa de Guerra",
  "Colete de Suporte Vital": "Colete Elemental",
  "Maça de Impacto Armazenada": "Maça de Impacto",
  "Núcleo de Sobrecarga": "Alma Biológica",
  "Alma Corrompida": "Alma Biológica",
  // Fase 6 (26/12): people/elemental power only on biological
  // pieces or skills -- renamed cards keep owners whole.
  "Lâmina Envenenada": "Lâmina Afiada",
  "Manoplas do Ímpeto": "Manoplas de Guerra",
  "Garras do Dreno": "Garras de Aço",
  "Ferrões de Quitina": "Manoplas de Quitina",
  "Catalisador Ígneo": "Manoplas Ígneas",
  "Catalisador Abissal": "Manoplas Abissais",
  "Catalisador Primordial": "Manoplas Primordiais",
  "Amuleto da Maré": "Amuleto da Mira",
  "Manto da Ilusão": "Manto Reforçado",
  "Grevas do Instinto": "Grevas Velozes",
  "Fortaleza Armazenada": "Égide do Castelo",
  // Human cards were removed: they become partner equipment.
  "Peitoral de Emergência": "Peitoral Leve",
  "Barreira Pessoal": "Barreira de Pedra",
  // Ward family removed (23/12): its three cards were transformed
  // into new pieces of existing families; owners receive the
  // transformed card in collection and deck.
  "Sincronia Vital": "Passos Sincronizados",
  "Barreira de Pedra": "Escudo de Basalto",
  "Casulo de Emergência": "Armadura Casulo",
};

/**
 * Fase 1 (weapon/shield/armor): card names/ids did not change, so a
 * pre-Fase-1 save object (old `family`: movement, corrupted,
 * oneHandWeapon...) refreshes by name into the new type/subclass —
 * collection copies and deck entries are preserved one for one,
 * including the corrupted version flag. Nothing is dropped for
 * having an old family value; only unknown names drop, as before.
 */
export function migrateCard(raw: unknown): NexianCard | null {
  const name = (raw as { name?: string })?.name;
  if (!name) return null;
  // Follow rename chains (old -> Etapa 2.1 name -> reorganized name).
  let mapped = name;
  for (let hop = 0; hop < 4 && CARD_NAME_MAP[mapped]; hop++) {
    mapped = CARD_NAME_MAP[mapped];
  }
  const catalog =
    cardByName(mapped) ??
    ALL_CARDS.find((c) => c.name.toLowerCase() === mapped.toLowerCase());
  if (catalog) return catalog;
  // Player-forged piece (Fase 6): no catalog entry -- it survives
  // as its own base snapshot, sanitized to the known shape.
  const data = raw as Partial<NexianCard>;
  if (
    data.created &&
    data.baseCard &&
    typeof data.baseCard.name === "string" &&
    Array.isArray(data.baseCard.statsChanges)
  ) {
    const base = JSON.parse(JSON.stringify(data.baseCard)) as NexianCard;
    const normalized = normalizeCreatedCard(base);
    return { ...normalized, baseCard: normalized.baseCard ?? normalized };
  }
  return null;
}

/**
 * Card rules 26/12: a created piece from before the rules (e.g. a
 * helmet with only defense, common costing 2 mana) is re-forged
 * under the new rules keeping name, path, subclass and biological
 * identity -- deterministic by name, nothing is lost. A piece that
 * already obeys the rules keeps its exact roll.
 */
function createdObeysCardRules(card: NexianCard): boolean {
  const positives = card.statsChanges.filter((c) => c.value > 0);
  const flat = positives.filter((c) => c.type === "fixed");
  const percent = positives.filter((c) => c.type === "percentage");
  if (card.statsChanges.some((c) => c.value < 0 && c.stat !== "vel"))
    return false;
  // Perneira nunca tem debuff de velocidade (Humberto, 30/12):
  // peça antiga assim re-forja pelas regras atuais, sem perder nada.
  if (
    card.armorSubclass === "greaves" &&
    card.statsChanges.some((c) => c.stat === "vel" && c.value < 0)
  )
    return false;
  if (card.cardType === "shield")
    return positives.length === 0 && (card.resistancePool ?? 0) > 0;
  const allowed: Record<string, string[]> = {
    weapon: ["physicalAtk", "elementalAtk", "critical"],
    helmet: ["accuracy", "resistance", "critical"],
    chestplate: ["def", "resistance"],
    gauntlets: ["physicalAtk", "elementalAtk", "resistance"],
    greaves: ["vel", "accuracy", "resistance"],
  };
  const key =
    card.cardType === "armor" ? (card.armorSubclass ?? "") : card.cardType;
  if (!positives.every((c) => (allowed[key] ?? []).includes(c.stat)))
    return false;
  if (
    card.armorSubclass === "gauntlets" &&
    positives.some((c) => c.stat === "physicalAtk") &&
    positives.some((c) => c.stat === "elementalAtk")
  )
    return false;
  if (card.rarity === "common")
    // Hybrid weapon exception: physical + elemental are one split
    // main effect, with no third stat.
    return (
      (flat.length <= 1 ||
        (card.created?.path === "weaponHybrid" && flat.length === 2)) &&
      percent.length === 0 &&
      card.manaCost === 1 &&
      card.durationTurns >= 4
    );
  if (card.rarity === "rare")
    return flat.length <= 2 && percent.length === 0 && card.manaCost >= 2 && card.manaCost <= 3 && card.durationTurns >= 4;
  if (card.rarity === "corrupted") {
    // Biological categories (26/12): a piece from before them
    // (element boost instead of its own skill, no kind) reforges
    // keeping name/path/identity.
    const kind = biologicalKindOf(card.created?.people, card.created?.element);
    if (!kind || card.biological?.kind !== kind) return false;
    const skill = card.modifiers?.biologicalSkill;
    if (!skill) return false;
    // No passive amplifier (26/12 night): a piece carrying the
    // old amplifier, or the old skill values (cooldown 3, people
    // chance 20%), reforges keeping name/path/identity -- the
    // description then shows the skill it grants, nothing more.
    if ((card.modifiers as { passiveBoost?: unknown })?.passiveBoost)
      return false;
    const current = CREATION.biologicalSkill[kind];
    if (
      skill.damage !== current.damage ||
      skill.cooldownRounds !== current.cooldownRounds ||
      skill.effectChance !== current.effectChance ||
      skill.hpCostPercent !== current.hpCostPercent
    )
      return false;
  }
  return flat.length >= 2 && percent.length >= 1 && card.durationTurns >= 3 && card.durationTurns <= 5;
}

function normalizeCreatedCard(base: NexianCard): NexianCard {
  if (createdObeysCardRules(base)) return base;
  let seed = 0;
  for (const ch of base.name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return forgeCreatedCard(
    {
      path: (base.created?.path ?? "weaponPhysical") as CreationPath,
      rarity: base.rarity,
      armorSubclass: base.armorSubclass,
      kind: biologicalKindOf(base.created?.people, base.created?.element),
      people: base.created?.people,
      element: base.created?.element as never,
      twoHanded: base.created?.twoHanded ?? base.twoHanded,
      gauntletAttackKind:
        base.created?.gauntletAttackKind ??
        (base.armorSubclass === "gauntlets" &&
        base.statsChanges.some((c) => c.stat === "elementalAtk" && c.value > 0)
          ? "elemental"
          : undefined),
      name: base.name,
    },
    random
  );
}

export function migrateCards(raw: unknown): NexianCard[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(migrateCard)
    .filter((card): card is NexianCard => card !== null);
}

export function migrateNexian(raw: unknown): NexianProps {
  const data = ((raw as { props?: unknown })?.props ?? raw) as Record<
    string,
    unknown
  >;
  const template =
    Nexians.find((n) => n.name === data.name) ??
    Nexians.find((n) => n.name === "Ignis")!;
  const stats = (data.stats as NexianProps["stats"]) ?? template.stats;
  const legacyAtk = (stats as { atk?: number }).atk;
  // Fase 5.5 migration: old saves carry agility (merged into speed,
  // half of it) and resistanceElemental (renamed to resistance).
  const legacy = stats as { agility?: number; resistanceElemental?: number };
  const { agility: _agility, resistanceElemental: _resistanceElemental, ...cleanStats } =
    stats as unknown as Record<string, unknown>;
  void _agility; void _resistanceElemental;
  // Fase 8 (28/12): a pre-evolution Ignis save has no marker and
  // its stage 1 was the art/stats that are stage 2 now, so it
  // migrates up keeping stats/progression exactly. A save with
  // the marker truly starts at the new stage 1.
  const savedStage = typeof data.stage === "number" ? data.stage : 1;
  const isIgnis = template.name === "Ignis";
  const preEvolutionSave =
    isIgnis && data.evolutionVersion !== IGNIS_EVOLUTION_VERSION;
  return {
    ...template,
    stats: {
      ...template.stats,
      ...(cleanStats as unknown as NexianProps["stats"]),
      physicalAtk: stats.physicalAtk ?? legacyAtk ?? template.stats.physicalAtk,
      elementalAtk: stats.elementalAtk ?? legacyAtk ?? template.stats.elementalAtk,
      vel:
        typeof legacy.agility === "number"
          ? (stats.vel ?? template.stats.vel) + Math.round(legacy.agility / 2)
          : stats.vel ?? template.stats.vel,
      resistance:
        stats.resistance ?? legacy.resistanceElemental ?? template.stats.resistance,
      accuracy: stats.accuracy ?? 100,
    },
    level: typeof data.level === "number" ? data.level : 0,
    exp: typeof data.exp === "number" ? data.exp : 0,
    stage: preEvolutionSave ? Math.max(2, savedStage) : savedStage,
    evolutionVersion: isIgnis ? IGNIS_EVOLUTION_VERSION : undefined,
    devStage:
      typeof data.devStage === "number"
        ? Math.max(1, Math.min(4, Math.floor(data.devStage)))
        : undefined,
    devStats:
      data.devStats && typeof data.devStats === "object"
        ? {
            ...template.stats,
            ...(data.devStats as NexianProps["stats"]),
            accuracy:
              (data.devStats as NexianProps["stats"]).accuracy ?? 100,
          }
        : undefined,
    // DEV level overlay migrates separately, never over the real.
    devLevel:
      typeof data.devLevel === "number"
        ? Math.max(0, Math.min(80, Math.floor(data.devLevel)))
        : undefined,
    devExp:
      typeof data.devExp === "number"
        ? Math.max(0, Math.floor(data.devExp))
        : undefined,
    synergy: typeof data.synergy === "number" ? data.synergy : 0,
    activeEffects: [],
    // Attribute training (25/12): old saves start untrained,
    // trained saves keep bonus/locks exactly.
    training: normalizeAttributeTraining(data.training),
    // Mounted skill kit (25/12): old saves start from the starter
    // kit; a saved kit is sanitized inside the nexian's elements,
    // invalid slots fall back to the starter slot. The DEV kit
    // overlay migrates separately and never overwrites the real.
    skillKit: normalizeSkillKit(
      data.skillKit,
      [template.element, template.secondaryElement].filter(
        (e): e is NonNullable<typeof e> => Boolean(e)
      ),
      template.skillKit!
    ),
    devSkillKit: data.devSkillKit
      ? normalizeSkillKit(
          data.devSkillKit,
          [template.element, template.secondaryElement].filter(
            (e): e is NonNullable<typeof e> => Boolean(e)
          ),
          template.skillKit!
        )
      : undefined,
    temporaryStage: undefined,
    temporaryStats: undefined,
  };
}

/** Returns PlayerProps-shaped data with nexianSquad as NexianProps[]. */
export function migrateSavedPlayer(parsed: Record<string, unknown>) {
  const squad = Array.isArray(parsed.nexianSquad)
    ? parsed.nexianSquad.map(migrateNexian)
    : [migrateNexian({ name: "Ignis" })];
  const acquiredRaw = Array.isArray(parsed.nexiansAcquired)
    ? parsed.nexiansAcquired.map(migrateNexian)
    : [];
  const cardsAcquired = migrateCards(parsed.cardsAcquired);
  const acquiredNames = new Set(cardsAcquired.map((c) => c.name));
  // Deck limit 14: an oversized old deck is trimmed (collection keeps
  // every card) and copies never exceed what the collection owns.
  const ownedCount = new Map<string, number>();
  for (const card of cardsAcquired) {
    ownedCount.set(card.name, (ownedCount.get(card.name) ?? 0) + 1);
  }
  const usedCount = new Map<string, number>();
  // Development key (25/12): absent in old saves means ON for
  // testing, so decks built with unowned cards survive intact.
  const devAllCards = parsed.devAllCards !== false;
  const deckBattle = migrateCards(parsed.deckBattle)
    .filter((c) => devAllCards || acquiredNames.has(c.name))
    .filter((c) => {
      const used = (usedCount.get(c.name) ?? 0) + 1;
      const allowed = Math.max(ownedCount.get(c.name) ?? 0, devAllCards ? 1 : 0);
      if (used > allowed) return false;
      usedCount.set(c.name, used);
      return true;
    })
    .slice(0, MAX_DECK_CARDS);
  // Starter is 10 cards now (23/12): a save from the 5-card era (or
  // any collection below 10) is completed with the missing starter
  // pieces, in the collection and in the deck up to 10.
  if (cardsAcquired.length < starterCards.length) {
    const owned = new Set(cardsAcquired.map((c) => c.name));
    for (const starter of starterCards) {
      if (!owned.has(starter.name)) cardsAcquired.push(starter);
    }
    const inDeck = new Set(deckBattle.map((c) => c.name));
    for (const starter of starterCards) {
      if (deckBattle.length >= starterCards.length) break;
      if (!inDeck.has(starter.name)) deckBattle.push(starter);
    }
  }
  return {
    ...parsed,
    nexianSquad: squad.length > 0 ? squad : [migrateNexian({ name: "Ignis" })],
    nexiansAcquired: acquiredRaw,
    cardsAcquired,
    deckBattle,
    mana: typeof parsed.mana === "number" ? Math.min(10, parsed.mana) : 0,
    // Fase 4: the generic bag migrates into named materials and is
    // emptied so it never migrates twice.
    bag: [],
    economy: normalizeEconomy(
      parsed.economy,
      parsed.bag,
      typeof parsed.battleWins === "number" ? parsed.battleWins : 0
    ),
    battleWins: typeof parsed.battleWins === "number" ? parsed.battleWins : 0,
    humanLevel: typeof parsed.humanLevel === "number" ? parsed.humanLevel : 0,
    // Fase 3: human stat points belong to the human. Old saves get
    // every point their level already earned as unspent.
    humanStats: normalizeHumanStatPoints(
      parsed.humanStats,
      squad[0]?.level ?? 0
    ),
    // Alchemist appearance: old saves choose once on the dashboard.
    humanGender: normalizeHumanGender(parsed.humanGender),
    // Fase 5: forge record (capacity %); old saves start at 0%.
    cardForge: normalizeCardForge(parsed.cardForge),
    // Three decks (25/12): legacy deck becomes Deck Iniciante,
    // nothing is lost; names refresh through the rename map.
    decks: normalizeDecks(
      Array.isArray(parsed.decks)
        ? parsed.decks.map((deck) => {
            const entry = deck as {
              id?: unknown;
              name?: unknown;
              cards?: unknown;
              buildPiece?: unknown;
            };
            return {
              id: entry.id,
              name: entry.name,
              // Escolha de especialização do deck (02/01);
              // normalizeDecks valida a peça.
              buildPiece: entry.buildPiece,
              cards: (Array.isArray(entry.cards) ? entry.cards : []).filter(
                (name): name is string =>
                  typeof name === "string" &&
                  (acquiredNames.has(name) || migrateCards([{ name }]).length > 0)
              ).map((name) => migrateCards([{ name }])[0]?.name ?? name),
            };
          })
        : undefined,
      deckBattle.map((c) => c.name)
    ),
    activeDeckId:
      typeof parsed.activeDeckId === "string" ? parsed.activeDeckId : undefined,
    devAllCards,
    // Skill swap warning preference (26/12): old saves warn.
    skillSwapWarningDisabled: parsed.skillSwapWarningDisabled === true,
    // Risky fuse popup preference (27/12): old saves warn.
    fuseWarningDisabled: parsed.fuseWarningDisabled === true,
    // Fase 5.6: relics; old saves start empty, prepared artifacts
    // (if any) convert so nothing is lost.
    // Fase 9: esquadra de suportes; save antigo abre com os
    // dois slots vazios, inválido/repetido/principal cai p/ vazio.
    supportSquad: normalizeSupportSquad(
      parsed.supportSquad,
      squad[0]?.name ?? "Ignis"
    ),
    relics: normalizeRelics(
      parsed.relics,
      normalizeEconomy(
        parsed.economy,
        parsed.bag,
        typeof parsed.battleWins === "number" ? parsed.battleWins : 0
      ).artifacts
    ),
  };
}
