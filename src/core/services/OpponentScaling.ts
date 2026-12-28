import type { NexianProps } from "../types/NexianTypes";
import type { NexianCard } from "../types/CardsTypes";
import { cardByName } from "../../data/NexianCards";
import {
  ignisOpponentStage,
  ignisStageStats,
} from "./NexianEvolution";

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
export function scaleNexianToLevel(
  base: NexianProps,
  level: number,
  options: { elite?: boolean } = {}
): NexianProps {
  const levels = Math.max(0, level);
  // Fase 8: an Ignis opponent carries the permanent stage of its
  // level band (15/35/60), Elite one stage up, cap 4. Other
  // nexians keep stage 1 until their four-stage lines exist.
  const stage =
    base.name === "Ignis" ? ignisOpponentStage(level, options.elite) : 1;
  const stageBase = base.name === "Ignis" ? ignisStageStats(stage) : base.stats;
  const hpMax = stageBase.hpMax + levels * 2;
  return {
    ...base,
    level,
    exp: 0,
    stage,
    temporaryStage: undefined,
    temporaryStats: undefined,
    devStage: undefined,
    devStats: undefined,
    devLevel: undefined,
    devExp: undefined,
    activeEffects: [],
    stats: {
      ...stageBase,
      hp: hpMax,
      hpMax,
      physicalAtk: stageBase.physicalAtk + levels,
      elementalAtk: stageBase.elementalAtk + levels,
      def: stageBase.def + levels,
      vel: stageBase.vel + levels,
    },
  };
}

/**
 * Opponent deck by level band (23/12): training starts with a
 * 10-card deck equivalent in strength to the player's starter
 * (same cost curve: five 1s / five 2s, one rare touch), so the
 * first battles are fair; higher bands swap in stronger pieces.
 */
export function opponentDeckForLevel(level: number): NexianCard[] {
  const pick = (...names: string[]) =>
    names.map((name) => cardByName(name)!).filter(Boolean);
  if (level <= 2)
    return pick(
      "Espada Curta", "Escudo Leve", "Peitoral Leve", "Lente de Mira",
      "Elmo de Ferro", "Garra Dilaceradora", "Escudo de Ferro",
      "Manoplas de Ferro", "Passos Sincronizados", "Espada Sombria"
    );
  if (level <= 5)
    return pick(
      "Garra Dilaceradora", "Escudo Leve", "Peitoral Leve", "Lente de Mira",
      "Elmo de Ferro", "Lâmina Afiada", "Escudo de Basalto",
      "Manoplas de Ferro", "Botas de Impulso", "Espada Sombria"
    );
  if (level <= 9)
    return pick(
      "Maça de Impacto", "Escudo de Metal Pesado", "Peitoral de Raízes",
      "Coroa de Guerra", "Manoplas de Ferro", "Botas de Impulso",
      "Espada Sombria", "Lâminas Gêmeas", "Escudo de Basalto",
      "Colete Elemental", "Lente de Mira", "Passos Sincronizados"
    );
  return pick(
    "Lâmina de Forja", "Égide do Castelo", "Armadura Casulo",
    "Coroa de Guerra", "Manoplas Ígneas", "Propulsor Sônico",
    "Espada Colossal", "Escudo de Metal Pesado", "Botas de Impulso",
    "Alma Biológica", "Colete Elemental", "Lança Etérea"
  );
}
