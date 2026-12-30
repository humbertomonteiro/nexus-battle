import type { StatType, Target } from "./Types";

/**
 * The biological/elemental effects plus physical pressure (desgaste/interrupção, 28/12) with a field animation
 * (Humberto, 25/12: "quero ter uma forma de ver acontecendo").
 * The core emits these as structured events; the arena renders
 * particles/movement per kind — never by parsing log text.
 */
export type EffectAnimationKind =
  | "impeto" | "dreno" | "veneno" | "instinto" | "cura" | "ilusao"
  | "queimadura" | "lentidao" | "eletrocutado" | "drenoSinergia"
  | "purificacao" | "luzVeloz" | "ventoOlhos" | "peleTerra" | "seivaViva"
  | "desgaste" | "interrupcao"
  /** Tick de dano/cura contínua de qualquer efeito (30/12):
   *  o nome do efeito viaja no evento para a arena rotular. */
  | "tick";

/** One effect proc to show on the field, on the bearer's side. */
export interface EffectAnimationEvent {
  kind: EffectAnimationKind;
  side: "player1" | "player2";
  /** Nome do efeito (tick genérico): a arena mostra no corpo. */
  name?: string;
}
import type { ArmorSubclass, BiologicalIdentity, CardModifiers, CardRarity, CardType, EquipmentSlot } from "./CardsTypes";

export interface Effect {
  name: string;
  target: Target;
  statsChanges: StatsChanges[];
  duration: number | "all";
  chance: number;
  description: string;
  /** HP aplicado a cada turno (DoT). Sem isso, HP aplica uma vez só. */
  hpPerTurn?: boolean;
  /** Equipment card occupying a body slot (Etapa 2.2). */
  slot?: EquipmentSlot;
  /** Name of the card that materialized this equipment. */
  cardName?: string;
  /** Type of the card that materialized this equipment. */
  cardType?: CardType;
  /** Two-handed weapon: occupies rightHand + leftHand. */
  twoHanded?: boolean;
  /** Remaining shield resistance; damage hits this before HP. */
  resistance?: number;
  /** Resistance when materialized, for wear/crack display. */
  resistanceMax?: number;
  /** Extra duration counters already lost to powerful hits. */
  defenseWear?: number;
  /** Card identity modifiers carried by equipped items. */
  modifiers?: CardModifiers;
  /** Biological identity of the equipped piece, when any. */
  biological?: BiologicalIdentity;
  /** Armor subclass of the equipped piece (armor reactions, 25/12). */
  armorSubclass?: ArmorSubclass;
  cardRarity?: CardRarity;
  cardManaCost?: number;
  cardHpCostPercent?: number;
  /** Synergy this piece generated when materialized (reaction cost). */
  synergyGain?: number;
  /**
   * Role in battle (efeitos 25/12): "cooldown" markers only gate a
   * passive, "charge" waits to intensify the next skill, "status" is
   * a plain buff/debuff. Equipment carries a slot instead.
   */
  kind?: "cooldown" | "charge" | "status";
  /** Harmful status even without negative stat changes (eletrocutado). */
  negative?: boolean;
  /** Bearer cannot attack while active, but may materialize cards. */
  blocksAttack?: boolean;
  /** Reapplying refreshes the duration instead of stacking/refusing. */
  refreshable?: boolean;
  /** Charge strength: +% on the next skill (Ímpeto). */
  nextSkillBoostPercent?: number;
  /** Campo ativo: +% damage on the bearer's elemental effects. */
  elementalEffectDamagePercent?: number;
  /** Muralha de suporte: pool separado do escudo de card. */
  supportShield?: boolean;
}

export interface StatsChanges {
  stat: StatType;
  value: number;
  type: "fixed" | "percentage";
}

export interface ActiveEffect extends Effect {
  remainingTurns: number | "all";
}

/**
 * Anything that can bear active effects/equipment: the nexian partner
 * and the human alchemist (Etapa 2.3). Structural, so both satisfy it.
 */
export interface EffectBearer {
  name: string;
  stats: { hp: number; hpMax: number };
  activeEffects: ActiveEffect[];
  setEffects(effects: ActiveEffect[]): void;
}
