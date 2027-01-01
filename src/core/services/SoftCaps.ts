/**
 * Tetos suaves (Humberto, 28/12): empilhar um stat só continua
 * valendo, mas cada ponto depois da faixa cheia vale menos --
 * build extrema segue forte, misturar stats volta a competir.
 * O valor bruto continua existindo (Progresso/detalhes mostram
 * bruto -> efetivo); a batalha lê o efetivo.
 *
 * - HP: sem teto. ATK fixo: sem teto; o bônus percentual total
 *   de ATK vale cheio até +20%, metade de +20 a +40%, teto
 *   efetivo +30%.
 * - Defesa: até 30 cheio, 31-45 metade, acima de 45 um quarto,
 *   redução máxima 50 (defesa bruta 50 -> 38,75 efetivo).
 * - Velocidade: ordem de turno usa o valor cheio; só o cálculo
 *   da ação extra amolece o bônus acima de +30% da base (metade).
 * - Precisão: teto efetivo 120; acima de 100, cada ponto cancela
 *   1 de vel só no desvio natural, sem cortar essa parcela abaixo
 *   da metade (ver BattleActor).
 * - Crítico: até 20 cheio, 21-35 metade, 36-50 um quarto
 *   (bruto 50 -> 31,25 efetivo).
 * - Resistência: a redução elemental (metade dos pontos, teto
 *   bruto 30%) vale cheia até 10%, metade de 10 a 20%, um quarto
 *   de 20 a 30% (bruto 30% -> 17,5% efetivo).
 * - Evolução temporária / Sobrecarga Nex (2 rounds) fura um
 *   pouco o teto: o efetivo anda 35% do caminho até o bruto
 *   (limitado ao teto duro antigo), só enquanto dura.
 */

export const SOFT_CAP_PIERCE = 0.35;

type Band = readonly [upTo: number, rate: number];

function banded(value: number, bands: readonly Band[]): number {
  let total = 0;
  let floor = 0;
  for (const [upTo, rate] of bands) {
    if (value <= floor) break;
    total += (Math.min(value, upTo) - floor) * rate;
    floor = upTo;
  }
  return total;
}

function pierce(effective: number, rawCapped: number, active: boolean): number {
  if (!active || rawCapped <= effective) return effective;
  return effective + SOFT_CAP_PIERCE * (rawCapped - effective);
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Bônus percentual total de ATK -> percentual efetivo. */
export function softAtkPercent(totalPercent: number, pierces = false): number {
  if (totalPercent <= 0) return totalPercent;
  const soft = Math.min(
    30,
    banded(totalPercent, [
      [20, 1],
      [40, 0.5],
      [Number.POSITIVE_INFINITY, 0],
    ])
  );
  return round2(pierce(soft, Math.min(totalPercent, 40), pierces));
}

/** Defesa bruta -> defesa efetiva (redução % do dano, teto 50). */
export function softDefense(rawDef: number, pierces = false): number {
  if (rawDef <= 0) return rawDef;
  const soft = Math.min(
    50,
    banded(rawDef, [
      [30, 1],
      [45, 0.5],
      [Number.POSITIVE_INFINITY, 0.25],
    ])
  );
  return round2(pierce(soft, Math.min(rawDef, 50), pierces));
}

/** Crítico bruto (pontos %) -> chance efetiva. */
export function softCritical(rawCritical: number, pierces = false): number {
  if (rawCritical <= 0) return rawCritical;
  const capped = Math.min(50, rawCritical);
  const soft = banded(capped, [
    [20, 1],
    [35, 0.5],
    [50, 0.25],
  ]);
  return round2(pierce(soft, capped, pierces));
}

/**
 * Resistência bruta (pontos) -> pontos efetivos. A redução
 * elemental é metade dos pontos (teto bruto 30%); o teto suave
 * mora na redução, e o retorno em pontos mantém o resto do
 * jogo (vantagem elemental amolecida) lendo o mesmo número.
 */
export function softResistance(rawResistance: number, pierces = false): number {
  if (rawResistance <= 0) return rawResistance;
  const rawReduction = Math.min(30, rawResistance / 2);
  const softReduction = banded(rawReduction, [
    [10, 1],
    [20, 0.5],
    [30, 0.25],
  ]);
  const effectivePoints = softReduction * 2;
  return round2(
    pierce(effectivePoints, Math.min(rawResistance, 60), pierces)
  );
}

/** Precisão bruta -> efetiva (teto 120; excesso cancela vel no desvio natural). */
export function softAccuracy(rawAccuracy: number): number {
  return Math.min(120, rawAccuracy);
}

/**
 * Velocidade que conta para a ação extra: bônus acima de +30%
 * da base vale metade. A ordem de turno usa a velocidade cheia.
 */
export function extraActionSpeed(effectiveVel: number, baseVel: number): number {
  const full = baseVel * 1.3;
  if (effectiveVel <= full) return effectiveVel;
  return round2(full + (effectiveVel - full) / 2);
}

/** Formata bruto/efetivo para a tela: inteiro ou decimal com vírgula. */
export function formatStatValue(value: number): string {
  const rounded = round2(value);
  return Number.isInteger(rounded)
    ? `${rounded}`
    : `${rounded}`.replace(".", ",");
}
