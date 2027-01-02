import { ALL_CARDS } from "../../data/NexianCards";
import type { NexianCard } from "../types/CardsTypes";
import {
  BUILD_REQUIREMENTS,
  buildPieceOf,
  type BuildPiece,
} from "./AlchemistBuilds";
import { forgedCard } from "./Forge";

export type DevBuildGrade = 1 | 2 | 3;

export interface DevBuildTest {
  piece: BuildPiece;
  grade: DevBuildGrade;
  cards: NexianCard[];
}

const percentsFor = (grade: DevBuildGrade): number[] =>
  grade === 1
    ? [30, 30, 30]
    : grade === 2
      ? [50, 50, 50, 50]
      : [100, 70, 70, 70, 70];

/**
 * Deck temporário do painel DEV de builds: cartas reais do
 * catálogo, cópias marcadas devOnly e aprimoramento só nestas
 * cópias. O restante do deck entra sem aprimoramento para
 * nenhuma outra especialização nascer junto.
 */
export function makeDevBuildTestDeck(
  piece: BuildPiece,
  grade: DevBuildGrade,
  maxCards = 14
): NexianCard[] {
  const requirement = BUILD_REQUIREMENTS[grade - 1];
  const percents = percentsFor(grade);
  const candidates = ALL_CARDS.filter(
    (card) => buildPieceOf(card) === piece
  ).sort(
    (a, b) =>
      Number(a.rarity === "corrupted") - Number(b.rarity === "corrupted") ||
      a.manaCost - b.manaCost ||
      a.name.localeCompare(b.name)
  );
  if (candidates.length < requirement.cards) {
    throw new Error(`Cartas insuficientes para testar ${piece}`);
  }

  const buildCards = candidates
    .slice(0, requirement.cards)
    .map((card, index) => ({
      ...forgedCard(card, {
        [card.name]: {
          percent: percents[index],
          affixes: [],
          pendingAffixes: 0,
        },
      }),
      devOnly: true,
    }));

  const used = new Set(buildCards.map((card) => card.name));
  const fillers = ALL_CARDS.filter(
    (card) =>
      !used.has(card.name) &&
      card.rarity !== "corrupted" &&
      buildPieceOf(card) !== piece
  )
    .sort((a, b) => a.manaCost - b.manaCost || a.name.localeCompare(b.name))
    .slice(0, Math.max(0, maxCards - buildCards.length))
    .map((card) => ({ ...card, forge: undefined, devOnly: true }));

  return [...buildCards, ...fillers].slice(0, maxCards);
}
