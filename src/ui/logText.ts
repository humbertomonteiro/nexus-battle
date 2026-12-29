/**
 * Core log messages carry colored emoji; the dark arena renders them
 * monochrome by stripping pictographs at display time (mechanics and
 * log content untouched).
 */
export function stripEmoji(text: string): string {
  return text
    .replace(/[\u{1F000}-\u{1FAFF}]/gu, "")
    .replace(/[\u{2300}-\u{27BF}]/gu, "")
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
  | "blocked"
  | "removed"
  | "expired"
  | "failed"
  | "reaction"
  | "counter"
  | "break"
  | "overload"
  | "fall"
  | "round"
  | "support"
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
  Cura: "water",
  Instinto: "forest",
  Ilusão: "darkness",
  Sobrecarga: "darkness",
  "Sobrecarga Nex": "fire",
};

const EFFECT_NAMES = Object.keys(EFFECT_LOG_ELEMENT).sort(
  (a, b) => b.length - a.length
);

export function parseBattleLogMessage(raw: string): BattleLogLine {
  const text = stripEmoji(raw)
    .replace(/^\[([^\]]+)\]\s*/, "$1: ")
    .replace(/[!]+$/, "")
    .replace(/\.$/, "")
    .trim();

  let m: RegExpMatchArray | null;

  // Suporte em batalha (Fase 10): entrada, Muralha e Ajuste.
  if ((m = text.match(/^(.+?) entrou com (.+?) \(Nv\. (\d+)\)$/)))
    return {
      kind: "support",
      title: m[2],
      detail: `${m[1]} entrou e saiu`,
      value: `Nv. ${m[3]}`,
    };
  if ((m = text.match(/^Muralha de (.+?): \+(\d+) de vida extra/)))
    return {
      kind: "shield",
      title: "Muralha",
      detail: `${m[1]} · ao lado do HP`,
      value: `+${m[2]}`,
    };
  if ((m = text.match(/^Muralha absorveu (\d+) de dano \((\d+)\/(\d+)/)))
    return {
      kind: "shield",
      title: "Muralha",
      detail: "vida extra absorveu",
      value: `-${m[1]} · ${m[2]}/${m[3]}`,
    };
  if ((m = text.match(/^Ajuste reduziu o cooldown de (.+?): (\d+) → (\d+)/)))
    return {
      kind: "support",
      title: "Ajuste",
      detail: m[1],
      value: `${m[2]} → ${m[3]}`,
    };

  // Eletrocutado bloqueando o ataque (o aviso que o Humberto não
  // via, 27/12): linha própria no histórico, cards liberados.
  if (
    (m = text.match(
      /^(.+?) está eletrocutado e não consegue atacar neste turno/
    ))
  )
    return {
      kind: "blocked",
      title: "Eletrocutado",
      detail: `${m[1]} não atacou · cards ainda pode`,
      element: "lightning",
    };

  // Sobrecarga Nex do estágio 4 (Fase 8).
  if ((m = text.match(/^Sobrecarga Nex! (.+?) entrou em sobrecarga/)))
    return {
      kind: "evolution",
      title: "Sobrecarga Nex",
      detail: `${m[1]} · +15% atk · +10% def`,
      value: "2 rounds",
      element: "fire",
    };
  // Fim da evolução: sobrecarga pós-evolução.
  if (
    (m = text.match(
      /^A (?:evolução|Sobrecarga Nex) de (.+?) acabou: sobrecarga/
    ))
  )
    return {
      kind: "overload",
      title: "Sobrecarga",
      detail: `${m[1]} · -20% atk/def · sinergia 30`,
      element: "darkness",
    };

  // Efeito removido (purificação/Campo) e efeito que expirou.
  if ((m = text.match(/^Efeito negativo (.+?) removido de (.+)$/)))
    return {
      kind: "removed",
      title: m[1],
      detail: `removido de ${m[2]}`,
      element: EFFECT_LOG_ELEMENT[m[1]],
    };
  if ((m = text.match(/^O Campo de (.+?) limpou os efeitos negativos$/)))
    return {
      kind: "removed",
      title: "Efeitos negativos removidos",
      detail: `Campo de ${m[1]}`,
    };
  if ((m = text.match(/^O efeito (.+?) em (.+?) acabou$/)))
    return {
      kind: "expired",
      title: m[1],
      detail: `acabou em ${m[2]}`,
      element: EFFECT_LOG_ELEMENT[m[1]],
    };

  // Efeito que não pegou: falha de chance, já ativo, dreno vazio.
  if ((m = text.match(/^Falha ao aplicar (.+?) em (.+)$/)))
    return {
      kind: "failed",
      title: m[1],
      detail: `não pegou em ${m[2]}`,
      element: EFFECT_LOG_ELEMENT[m[1]],
    };
  if ((m = text.match(/^(.+?) já está ativo em (.+?), não reaplicado$/)))
    return {
      kind: "failed",
      title: m[1],
      detail: `já ativo em ${m[2]}`,
      element: EFFECT_LOG_ELEMENT[m[1]],
    };
  if (/^Dreno sem efeito/.test(text))
    return {
      kind: "failed",
      title: "Dreno",
      detail: "oponente sem mana para roubar",
      element: "darkness",
    };

  // Pressão física (28/12): desgaste de equipamento e
  // interrupção do Campo.
  if (
    (m = text.match(
      /^Desgaste: (?:o Revestimento derrubou a última duração de (.+)|(.+?) perdeu 1 de duração)/
    ))
  )
    return {
      kind: "break",
      title: m[1] ?? m[2],
      detail: m[1] ? "desgaste · caiu" : "desgaste do Revestimento",
      value: "-1 duração",
    };
  if (
    (m = text.match(
      /^Interrupção: (?:a Propulsão encerrou o Campo de (.+)|o Campo de (.+?) perdeu 1 de duração)/
    ))
  )
    return {
      kind: "break",
      title: "Campo interrompido",
      detail: m[1] ?? m[2],
      value: m[1] ? "encerrou" : "-1 duração",
    };

  // Quebra: peitoral pelo crítico, duração derrubada/gasta.
  if ((m = text.match(/^(.+?) quebrou para evitar o crítico/)))
    return {
      kind: "break",
      title: m[1],
      detail: "quebrou · golpe vira normal",
    };
  if ((m = text.match(/^O crítico derrubou a última duração de (.+)$/)))
    return { kind: "break", title: m[1], detail: "caiu no crítico" };
  if ((m = text.match(/^(.+?) gastou a última duração na reação e caiu$/)))
    return { kind: "break", title: m[1], detail: "última duração · caiu" };
  if (
    (m = text.match(
      /^Crítico! A armadura de (.+?) perdeu 1 de duração \((.+)\)$/
    ))
  )
    return {
      kind: "break",
      title: "Crítico na armadura",
      detail: `${m[1]} · ${m[2]}`,
      value: "-1 duração",
    };

  // Reação: janela, escolha feita e desvio anulado.
  if ((m = text.match(/^Crítico vindo! (.+?) pode quebrar o peitoral/)))
    return {
      kind: "reaction",
      title: "Crítico vindo",
      detail: `${m[1]} pode quebrar o peitoral`,
    };
  if (
    (m = text.match(
      /^(.+?) pode anular o desvio(?: das perneiras)? com o elmo$/
    ))
  )
    return {
      kind: "reaction",
      title: "Anular desvio das perneiras?",
      detail: `${m[1]} · elmo`,
    };
  if ((m = text.match(/^Reação de (.+?): (.+)$/)))
    return { kind: "reaction", title: m[1], detail: m[2] };
  if (
    (m = text.match(
      /^(.+?) anulou o desvio(?: das perneiras)?: o golpe acerta$/
    ))
  )
    return {
      kind: "reaction",
      title: m[1],
      detail: "anulou o desvio das perneiras",
    };

  // Purificação e Campo: cura com nome próprio, sem parede.
  if (
    (m = text.match(
      /^Purificação: (.+?) se purificou e recuperou (\d+) de HP$/
    ))
  )
    return {
      kind: "heal",
      title: "Purificação",
      detail: m[1],
      value: `+${m[2]}`,
      element: "water",
    };
  if ((m = text.match(/^O Campo restaurou (\d+) de HP de (.+)$/)))
    return { kind: "heal", title: "Campo", detail: m[2], value: `+${m[1]}` };
  if ((m = text.match(/^(.+?) abriu (.+?): buff de área por (\d+) rounds$/)))
    return {
      kind: "effect",
      title: m[2],
      detail: `Campo de ${m[1]}`,
      value: `${m[3]} rounds`,
    };
  if (
    (m = text.match(
      /^Ímpeto: a habilidade de (.+?) saiu (\d+)% mais forte$/
    ))
  )
    return {
      kind: "effect",
      title: "Ímpeto",
      detail: m[1],
      value: `+${m[2]}%`,
      element: "fire",
    };
  if ((m = text.match(/^Nova habilidade desbloqueada: (.+)$/)))
    return { kind: "evolution", title: m[1], detail: "nova habilidade" };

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
      kind: "counter",
      title: `Contra-ataque · ${m[1]}`,
      detail: m[2],
      value: `-${m[3]}`,
    };

  // "Ignis usou Manipulação de Água I e restaurou 20 de HP"
  if ((m = text.match(/^(.+?) usou (.+?) e restaurou (\d+) de HP$/)))
    return { kind: "heal", title: m[2], detail: m[1], value: `+${m[3]}` };

  // "Varkoth sofreu 12 de dano devolvido pelo Instinto"
  if (
    (m = text.match(/^(.+?) sofreu (\d+) de dano devolvido pelo Instinto$/))
  )
    return {
      kind: "counter",
      title: "Instinto",
      detail: `${m[1]} · dano devolvido`,
      value: `-${m[2]}`,
      element: "forest",
    };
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
