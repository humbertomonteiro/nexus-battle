import type { RelicGrade } from "../core/services/Relics";

/** Duração do efeito de melhorar grau da relíquia (31/12):
 * mesmo padrão do treino de habilidade — grau maior, efeito
 * mais longo. Só II e III são alcançáveis melhorando. */
export const RELIC_GRADE_FX_DURATION: Partial<Record<RelicGrade, number>> = {
  2: 1150,
  3: 1450,
};
