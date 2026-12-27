/**
 * Core log messages carry colored emoji; the dark arena renders them
 * monochrome by stripping pictographs at display time (mechanics and
 * log content untouched).
 */
export function stripEmoji(text: string): string {
  return text
    .replace(/[\u{1F000}-\u{1FAFF}]/gu, "")
    .replace(/[\u{2600}-\u{27BF}]/gu, "")
    .replace(/[\u{2B00}-\u{2BFF}]/gu, "")
    .replace(/\uFE0F/g, "")
    .replace(/\u200D/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * One history line, already split for the eye (Humberto, 27/12):
 * icon kind + short name + who/where + the number on the right.
 * The core keeps writing full sentences; only the display parses.
 */
export type BattleLogKind =
  | "damage"
  | "heal"
  | "crit"
  | "dodge"
  | "effect"
  | "materialize"
  | "evolution"
  | "synergy"
  | "shield"
  | "fall"
  | "round"
  | "generic";

export interface BattleLogLine {
  kind: BattleLogKind;
  /** Short name: skill, effect, card or nexian. */
  title: string;
  /** Who → whom, or a short qualifier. */
  detail?: string;
  /** The number that matters, signed: "-25", "+12", "×1.5". */
  value?: string;
  /** Element behind an applied effect, for its icon/color. */
  element?: string;
}

/** Applied-effect names the arena announces (elemental + passives). */
export const EFFECT_LOG_ELEMENT: Record<string, string> = {
  Queimadura: "fire",
  Lentidão: "ice",
  Eletrocutado: "lightning",
  "Dreno de Sinergia": "darkness",
  Purificação: "water",
  "Luz Veloz": "light",
  "Vento nos Olhos": "wind",
  "Pele de Terra": "earth",
  "Seiva Viva": "forest",
  Veneno: "forest",
  Ímpeto: "fire",
  Dreno: "darkness",
};

const EFFECT_NAMES = Object.keys(EFFECT_LOG_ELEMENT).sort(
  (a, b) => b.length - a.length
);

export function parseBattleLogMessage(raw: string): BattleLogLine {
  const text = stripEmoji(raw)
    .replace(/^\[([^\]]+)\]\s*/, "$1: ")
    .replace(/!+$/, "")
    .trim();

  let m: RegExpMatchArray | null;

  // "Ignis usou Projeção de Fogo I e causou 25 de dano em Varkoth"
  if ((m = text.match(/^(.+?) usou (.+?) e causou (\d+) de dano em (.+)$/)))
    return {
      kind: "damage",
      title: m[2],
      detail: `${m[1]} → ${m[4]}`,
      value: `-${m[3]}`,
    };

  // "Contra-ataque de Manoplas: Ignis sofreu 9 de dano"
  if ((m = text.match(/^Contra-ataque de (.+?): (.+?) sofreu (\d+) de dano$/)))
    return {
      kind: "damage",
      title: `Contra-ataque · ${m[1]}`,
      detail: m[2],
      value: `-${m[3]}`,
    };

  // "Varkoth sofreu 12 de dano devolvido pelo Instinto"
  if ((m = text.match(/^(.+?) sofreu (\d+) de dano(.*)$/)))
    return {
      kind: "damage",
      title: m[1],
      detail: m[3].trim() || undefined,
      value: `-${m[2]}`,
    };

  if ((m = text.match(/CRÍTICO X ([\d.,]+)/i)))
    return { kind: "crit", title: "Crítico", value: `×${m[1]}` };

  // "Seiva Viva: Ignis recuperou 12 de HP" / "Ignis recuperou 12 de HP…"
  if ((m = text.match(/^(?:(.+?): )?(.+?) recuperou (\d+) de HP(.*)$/))) {
    const effect = m[1] && EFFECT_LOG_ELEMENT[m[1]] ? m[1] : null;
    return {
      kind: "heal",
      title: effect ?? m[2],
      detail: effect ? m[2] : m[4].trim() || undefined,
      value: `+${m[3]}`,
      element: effect ? EFFECT_LOG_ELEMENT[effect] : undefined,
    };
  }
  if ((m = text.match(/^(.+?) curou ([\d.,]+) de HP em (.+)$/)))
    return {
      kind: "heal",
      title: m[1],
      detail: m[3],
      value: `+${Math.round(Number(m[2].replace(",", ".")))}`,
    };

  if ((m = text.match(/^(.+?) desviou(?: do ataque (.+?)| com (.+?))?$/)))
    return {
      kind: "dodge",
      title: m[1],
      detail: m[2] ? `desviou de ${m[2]}` : m[3] ? `desviou com ${m[3]}` : "desviou",
    };
  if (/desviou|errou|ilusão/i.test(text))
    return { kind: "dodge", title: text };

  // "Humberto materializou Espada Curta em Ignis"
  if ((m = text.match(/^(.+?) materializou (.+?) em ([^!(]+?)(?:!.*| \(.*\))?$/)))
    return { kind: "materialize", title: m[2], detail: `em ${m[3].trim()}` };

  // "Storm declarou Propulsão de Vento II contra Ignis (dano estimado ~71)…"
  if (
    (m = text.match(
      /^(.+?) declarou (.+?) contra (.+?) \(dano estimado ~(\d+)\)/
    ))
  )
    return {
      kind: "damage",
      title: m[2],
      detail: `${m[1]} → ${m[3]} · reação?`,
      value: `~${m[4]}`,
    };

  if ((m = text.match(/^(?:NEX EVOLUTION! )?(.+?) evoluiu para o Estágio (\d+)/)))
    return {
      kind: "evolution",
      title: m[1],
      detail: "evoluiu",
      value: `Estágio ${m[2]}`,
    };

  if ((m = text.match(/^\+(\d+) de sinergia/)))
    return { kind: "synergy", title: "Sinergia da dupla", value: `+${m[1]}` };

  // "Escudo de Ferro (escudo) absorveu 14 de dano (6/20 de resistência)"
  if ((m = text.match(/^(.+?) absorveu (\d+)(.*)$/)))
    return {
      kind: "shield",
      title: m[1].replace(/\s*\(escudo\)$/, ""),
      detail: /quebrou|caiu/.test(m[3]) ? "absorveu e quebrou" : "absorveu",
      value: m[2],
    };

  if ((m = text.match(/^Round (\d+)(?: — ordem: (.+))?$/)))
    return { kind: "round", title: `Round ${m[1]}`, detail: m[2] };

  // Applied effects: "Queimadura: Varkoth está queimando",
  // "Veneno: Varkoth foi envenenado e ficou entorpecido",
  // "Trevas roubou 4 de sinergia da dupla de Varkoth"
  if ((m = text.match(/^Trevas roubou (\d+) de sinergia da dupla de (.+)$/)))
    return {
      kind: "effect",
      title: "Dreno de Sinergia",
      detail: m[2],
      value: `-${m[1]}`,
      element: "darkness",
    };
  for (const name of EFFECT_NAMES) {
    if (text.startsWith(`${name}:`)) {
      const rest = text.slice(name.length + 1).trim();
      return {
        kind: "effect",
        title: name,
        detail: rest,
        element: EFFECT_LOG_ELEMENT[name],
      };
    }
  }
  if ((m = text.match(/^Efeito (.+?) aplicado em (.+)$/)))
    return { kind: "effect", title: m[1], detail: m[2] };

  if ((m = text.match(/^(.+?) caiu(?::.*)?$/)))
    return { kind: "fall", title: m[1], detail: "caiu" };

  return { kind: "generic", title: text };
}
