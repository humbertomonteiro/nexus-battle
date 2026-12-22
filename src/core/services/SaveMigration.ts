import { Nexians } from "../../data/NexiansData";
import { ALL_CARDS, cardByName } from "../../data/NexianCards";
import type { NexianCard } from "../types/CardsTypes";
import type { NexianProps } from "../types/NexianTypes";

/**
 * Graceful migration of pre-canon saves (Etapa 2.1): old races/elements,
 * Kryon in the squad, damage/heal cards and unique-skill fields must
 * never break the app. Nexians are refreshed from the canon template
 * (keeping level/exp/stage/stats); Kryon becomes Ignis keeping its
 * progression. Cards are refreshed by mapped name; unknown cards drop.
 */

const CARD_NAME_MAP: Record<string, string> = {
  "Raio Laser": "Lente de Mira Armazenada",
  "Ataque pesado": "Núcleo de Massa",
  "Energia Cortante": "Garras Armazenadas",
  "Veneno Sombrio": "Lâmina Envenenada Armazenada",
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
};

export function migrateCard(raw: unknown): NexianCard | null {
  const name = (raw as { name?: string })?.name;
  if (!name) return null;
  const mapped = CARD_NAME_MAP[name] ?? name;
  return (
    cardByName(mapped) ??
    ALL_CARDS.find((c) => c.name.toLowerCase() === mapped.toLowerCase()) ??
    null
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
  return {
    ...template,
    stats: { ...template.stats, ...stats },
    level: typeof data.level === "number" ? data.level : 0,
    exp: typeof data.exp === "number" ? data.exp : 0,
    stage: typeof data.stage === "number" ? data.stage : 1,
    synergy: typeof data.synergy === "number" ? data.synergy : 0,
    activeEffects: [],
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
  const deckBattle = migrateCards(parsed.deckBattle).filter((c) =>
    acquiredNames.has(c.name)
  );
  return {
    ...parsed,
    nexianSquad: squad.length > 0 ? squad : [migrateNexian({ name: "Ignis" })],
    nexiansAcquired: acquiredRaw,
    cardsAcquired,
    deckBattle,
    mana: typeof parsed.mana === "number" ? Math.min(10, parsed.mana) : 0,
    bag: Array.isArray(parsed.bag) ? parsed.bag : [],
    battleWins: typeof parsed.battleWins === "number" ? parsed.battleWins : 0,
    humanLevel: typeof parsed.humanLevel === "number" ? parsed.humanLevel : 0,
  };
}
