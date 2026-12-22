import type { NexianProps } from "../types/NexianTypes";
import type { NexianCard } from "../types/CardsTypes";
import {
  nexianCardsDamage,
  nexianCardsEquipment,
  nexianCardsHeal,
} from "../../data/NexeainCards";

/**
 * Oponente que escala (Etapa 1): o nível do oponente de treino acompanha
 * o progresso do jogador (nível do Nexian + vitórias acumuladas), os stats
 * sobem na mesma curva do gainExp e o deck melhora por faixa de nível.
 * Nada de oponente nível 0 para sempre.
 */

export type DifficultyLabel = "easy" | "medium" | "hard";

/**
 * Nível do oponente: base no nível do jogador, +1 a cada 2 vitórias,
 * sempre pelo menos 1 e no máximo 5 acima do jogador (treino justo).
 */
export function calcOpponentLevel(playerLevel: number, battleWins: number): number {
  const fromWins = Math.floor(Math.max(0, battleWins) / 2);
  const level = Math.max(1, playerLevel + fromWins);
  return Math.min(level, playerLevel + 5);
}

export function difficultyFor(opponentLevel: number, playerLevel: number): DifficultyLabel {
  const diff = opponentLevel - playerLevel;
  if (diff <= 0) return "easy";
  if (diff <= 2) return "medium";
  return "hard";
}

/**
 * Aplica o nível aos stats na mesma curva do gainExp do jogador
 * (+2 hpMax, +1 atk/def/vel por nível), sem mutar o dado original.
 */
export function scaleNexianToLevel(base: NexianProps, level: number): NexianProps {
  const levels = Math.max(0, level);
  const hpMax = base.stats.hpMax + levels * 2;
  return {
    ...base,
    level,
    exp: 0,
    stage: 1,
    temporaryStage: undefined,
    temporaryStats: undefined,
    activeEffects: [],
    energyUniqueSkill: 0,
    stats: {
      ...base.stats,
      hp: hpMax,
      hpMax,
      atk: base.stats.atk + levels,
      def: base.stats.def + levels,
      vel: base.stats.vel + levels,
    },
  };
}

/** Deck do oponente por faixa de nível: quanto maior, melhor o suporte. */
export function opponentDeckForLevel(level: number): NexianCard[] {
  const shield = nexianCardsEquipment[0]; // Escudo de ferro
  const healSmall = nexianCardsHeal[0]; // Cura Sinergica
  const healMedium = nexianCardsHeal[1]; // Poção de Regeneração
  const damageSmall = nexianCardsDamage[2]; // Energia Cortante
  const damageRare = nexianCardsDamage[4]; // Raio Fulminante
  const amplifier = nexianCardsEquipment[7]; // Amplificador elemental
  const gauntlets = nexianCardsEquipment[1]; // Manoplas de ataque

  if (level <= 2) return [shield, healSmall, healMedium];
  if (level <= 5) return [shield, gauntlets, healMedium, damageSmall];
  if (level <= 9) return [shield, amplifier, healMedium, damageSmall, damageRare];
  return [shield, amplifier, gauntlets, healMedium, damageRare, nexianCardsHeal[2]];
}
