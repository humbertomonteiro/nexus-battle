import type { NexianProps } from "../types/NexianTypes";
import type { NexianCard } from "../types/CardsTypes";
import { cardByName } from "../../data/NexianCards";

/**
 * Oponente que escala (Etapa 1): o nível do oponente de treino acompanha
 * o progresso do jogador (nível do Nexian + vitórias acumuladas), os stats
 * sobem na mesma curva do gainExp e o deck melhora por faixa de nível.
 * Nada de oponente nível 0 para sempre.
 */

export type DifficultyLabel = "easy" | "medium" | "hard";

/**
 * Nível do oponente (rebalanceado 23/12 — Humberto enfrentava
 * oponentes dois/três níveis acima e estava muito difícil vencer):
 * mesmo nível do jogador, no máximo +1 depois de 10 vitórias
 * acumuladas. A escalada antiga (+1 a cada 2 vitórias, teto +5)
 * corria na frente do XP do jogador (nível pede 100+50×nível de XP,
 * ~80-100 por vitória): no nível 3 o oponente já vinha nível 6.
 * Dificuldade agora vem do deck por faixa e da IA, não de nível
 * inflado.
 */
export function calcOpponentLevel(playerLevel: number, battleWins: number): number {
  const bonus = battleWins >= 10 ? 1 : 0;
  return Math.max(1, playerLevel + bonus);
}

export function difficultyFor(opponentLevel: number, playerLevel: number): DifficultyLabel {
  const diff = opponentLevel - playerLevel;
  if (diff < 0) return "easy";
  // Lv0 vs Lv1 is the floor of the scale, not a hard fight.
  if (diff === 0 || playerLevel === 0) return "medium";
  return "hard";
}

/**
 * Aplica o nível aos stats na mesma curva do gainExp do jogador
 * (+2 hpMax, +1 atk físico/elemental/def/vel por nível), sem mutar o dado original.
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
    stats: {
      ...base.stats,
      hp: hpMax,
      hpMax,
      physicalAtk: base.stats.physicalAtk + levels,
      elementalAtk: base.stats.elementalAtk + levels,
      def: base.stats.def + levels,
      vel: base.stats.vel + levels,
    },
  };
}

/** Opponent deck by level band: valid new-set cards, better pieces later. */
export function opponentDeckForLevel(level: number): NexianCard[] {
  const pick = (...names: string[]) =>
    names.map((name) => cardByName(name)!).filter(Boolean);
  if (level <= 2)
    return pick("Peitoral Leve", "Escudo de Ferro", "Sincronia Vital");
  if (level <= 5)
    return pick("Peitoral Leve", "Escudo de Ferro", "Garra Dilaceradora", "Sincronia Vital");
  if (level <= 9)
    return pick("Escudo Leve", "Espada Sombria", "Botas de Impulso", "Barreira de Pedra", "Lente de Mira");
  return pick("Escudo de Metal Pesado", "Machado de Guerra", "Botas de Impulso", "Casulo de Emergência", "Alma Corrompida", "Colete Elemental");
}
