import type { Player } from "../entities/Player";
import {
  HUMAN_STAT_KEYS,
  HUMAN_STAT_POINT_VALUES,
  type HumanStatKey,
} from "../entities/Human";
import type { RelicBonuses } from "./Relics";
import {
  softAccuracy,
  softAtkPercent,
  softCritical,
  softDefense,
  softResistance,
} from "./SoftCaps";

/**
 * Build summary for Progresso (Humberto, 28/12): the nexian's own
 * stats with no buff, what each build layer adds -- skills,
 * relics, human points and attribute training -- and the final
 * build value before battle-only effects (cards, synergy power,
 * elemental effects). Mirrors Nexian.getEffectiveStat without
 * mutating the nexian: percent applies over base + fixed build,
 * critical/resistance read percent as points, and the soft caps
 * (28/12) turn the raw final into the effective final -- the
 * panel shows bruto -> efetivo when they differ.
 */

export interface BuildStatRow {
  stat: HumanStatKey;
  /** Nexian's own stat, no build layer on top. */
  base: number;
  training: number;
  skillFixed: number;
  skillPercent: number;
  relicFixed: number;
  relicPercent: number;
  /** Stat value granted by the human's distributed points. */
  points: number;
  /** Points distributed into this stat. */
  pointsSpent: number;
  /** Base + every build layer, before battle effects (bruto). */
  rawFinal: number;
  /** Raw final after the soft cap -- what battle reads. */
  final: number;
}

export interface BuildSummary {
  rows: BuildStatRow[];
  relics: RelicBonuses;
  /** Rough build score for display only; formula in powerOf. */
  power: number;
  pointsSpent: number;
  pointsUnspent: number;
}

function finalOf(row: Omit<BuildStatRow, "final" | "rawFinal">): {
  rawFinal: number;
  final: number;
} {
  const fixed =
    row.base + row.training + row.skillFixed + row.relicFixed + row.points;
  const percent = row.skillPercent + row.relicPercent;
  if (row.stat === "critical" || row.stat === "resistance") {
    const points = Math.round(fixed + percent);
    return {
      rawFinal: points,
      final:
        row.stat === "critical"
          ? softCritical(points)
          : softResistance(points),
    };
  }
  const rawFinal = Math.max(1, Math.round(fixed * (1 + percent / 100)));
  if (row.stat === "physicalAtk" || row.stat === "elementalAtk") {
    return {
      rawFinal,
      final: Math.max(
        1,
        Math.round(fixed * (1 + softAtkPercent(percent) / 100))
      ),
    };
  }
  if (row.stat === "def") return { rawFinal, final: softDefense(rawFinal) };
  if (row.stat === "accuracy")
    return { rawFinal, final: softAccuracy(rawFinal) };
  // HP e velocidade (ordem de turno) sem teto suave.
  return { rawFinal, final: rawFinal };
}

/**
 * Display score: HP and accuracy weigh less because their scale
 * is bigger; everything else counts whole. Only compares builds
 * of the same nexian -- it is not a balance number.
 */
function powerOf(rows: BuildStatRow[]): number {
  const byStat = new Map(rows.map((row) => [row.stat, row.final]));
  return Math.round(
    (byStat.get("hpMax") ?? 0) / 5 +
      (byStat.get("physicalAtk") ?? 0) +
      (byStat.get("elementalAtk") ?? 0) +
      (byStat.get("def") ?? 0) +
      (byStat.get("vel") ?? 0) +
      (byStat.get("resistance") ?? 0) +
      (byStat.get("critical") ?? 0) +
      (byStat.get("accuracy") ?? 0) / 5
  );
}

export function buildSummary(player: Player): BuildSummary {
  const nexian = player.activeNexian;
  const relics = player.relicBonuses();
  const human = player.humanStats;
  const rows = HUMAN_STAT_KEYS.map((stat) => {
    const skill = stat === "hpMax" ? { fixed: 0, percent: 0 } : nexian.skillBonus(stat);
    const row: Omit<BuildStatRow, "final" | "rawFinal"> = {
      stat,
      base: nexian.stats[stat] ?? 0,
      training: nexian.trainingBonus(stat),
      skillFixed: skill.fixed,
      skillPercent: skill.percent,
      relicFixed:
        stat === "elementalAtk"
          ? relics.elementalAtk
          : stat === "physicalAtk"
            ? relics.physicalAtk
            : 0,
      relicPercent:
        stat === "elementalAtk"
          ? relics.elementalAtkPercent
          : stat === "physicalAtk"
            ? relics.physicalAtkPercent
            : 0,
      points: human[stat] * HUMAN_STAT_POINT_VALUES[stat],
      pointsSpent: human[stat],
    };
    return { ...row, ...finalOf(row) };
  });
  return {
    rows,
    relics,
    power: powerOf(rows),
    pointsSpent: HUMAN_STAT_KEYS.reduce((sum, key) => sum + human[key], 0),
    pointsUnspent: human.unspent,
  };
}
