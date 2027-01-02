import type { EquipmentSlot, NexianCard } from "../types/CardsTypes";

/**
 * Builds do alquimista (Humberto, 01/01): a alcunha vem do deck
 * usado em batalha -- sem build secundária; três decks, três
 * alcunhas possíveis. Grau I: 3 cartas da peça a 30%+ de
 * aprimoramento; II: 4 a 50%+; III: 5, uma a 100% e as outras
 * a 70%+. Sem escolha salva, a ativa é a de maior grau
 * (empate: mais cartas válidas, depois mais cartas da peça);
 * com mais de uma conquistada no deck, o jogador pode ativar
 * outra e a escolha fica salva naquele deck (02/01).
 */

export type BuildPiece =
  | "shield"
  | "chest"
  | "helmet"
  | "greaves"
  | "gauntlets"
  | "weapon";

export type BuildGrade = 0 | 1 | 2 | 3;

export interface BuildDefinition {
  piece: BuildPiece;
  label: string;
  /** Plural da peça p/ a exigência curta ("Aprimore 3 escudos…"). */
  plural: string;
  article: "um" | "uma";
  slot: EquipmentSlot;
  /** Alcunha por grau (I, II, III), nomes do Humberto. */
  nicknames: [string, string, string];
  effects: [string, string, string];
}

export const BUILD_DEFINITIONS: BuildDefinition[] = [
  {
    piece: "shield",
    label: "Escudo",
    plural: "escudos",
    article: "um",
    slot: "leftHand",
    nicknames: ["Defensor", "Guardião de Ferro", "Bastião"],
    effects: [
      "Escudos recebem +20% de pool.",
      "Devolve 25% do dano absorvido pelo pool.",
      "Escudo equipado destruído por ataque causa onda de choque de 50% do pool original.",
    ],
  },
  {
    piece: "chest",
    label: "Peitoral",
    plural: "peitorais",
    article: "um",
    slot: "chest",
    nicknames: ["A Fortaleza Viva", "O Colosso", "O Inquebrável"],
    effects: [
      "+10% de HP máximo.",
      "Evita até dois críticos por peitoral; no segundo, recebe 50% do dano crítico e o peitoral quebra.",
      "Uma vez por batalha, pode não quebrar ao evitar crítico gastando metade da sinergia atual.",
    ],
  },
  {
    piece: "helmet",
    label: "Elmo",
    plural: "elmos",
    article: "um",
    slot: "head",
    nicknames: ["O Observador", "Olho de Predador", "O Oráculo de Guerra"],
    effects: [
      "Evitar desvio ganha +6 de sinergia e +4 de precisão até o fim do round.",
      "30% de chance de evitar esquiva de qualquer tipo, perdendo 2 de resistência e 8 de sinergia.",
      "Vê crítico e ataque final; só contra ataque que mataria, pode quebrar uma peça de armadura para evitar e ficar com 1 de HP.",
    ],
  },
  {
    piece: "greaves",
    label: "Perneiras",
    plural: "perneiras",
    article: "uma",
    slot: "legs",
    nicknames: ["O Andarilho Espectral", "Sombra Errante", "O Fantasma"],
    effects: [
      "+10 pontos percentuais na chance de desviar das perneiras.",
      "Uma vez por batalha, pode evitar um ataque com certeza, mas as perneiras quebram.",
      "Pode destruir um equipamento de outro tipo, menos arma, para ter ataque duplo; segundo ataque com 60% da força.",
    ],
  },
  {
    piece: "gauntlets",
    label: "Manoplas",
    plural: "manoplas",
    article: "uma",
    slot: "arms",
    nicknames: ["O Retribuidor", "Devorador de Golpes", "O Punho da Vingança"],
    effects: [
      "+15 pontos percentuais de contra-ataque.",
      "25% de chance de contra-ataque crítico.",
      "Devolve 100% do dano recebido; 15% de chance de refletir todo o ataque e não receber o dano.",
    ],
  },
  {
    piece: "weapon",
    label: "Arma",
    plural: "armas",
    article: "uma",
    slot: "rightHand",
    nicknames: ["O Ceifador", "O Destruidor", "O Aniquilador"],
    effects: [
      "Gasta 1 de duração da arma para aumentar o buff dela em +25% naquele ataque.",
      "Gasta 10% do HP máximo para atacar e garantir crítico.",
      "Descarta a arma lançando no inimigo, causando 150% do buff da arma como dano e garantindo crítico.",
    ],
  },
];

export const BUILD_REQUIREMENTS = [
  { grade: 1 as const, cards: 3, percent: 30 },
  { grade: 2 as const, cards: 4, percent: 50 },
  { grade: 3 as const, cards: 5, percent: 70 },
];

export function buildPieceOf(card: NexianCard): BuildPiece | null {
  if (card.cardType === "shield") return "shield";
  if (card.cardType === "weapon") return "weapon";
  switch (card.armorSubclass) {
    case "chestplate":
      return "chest";
    case "helmet":
      return "helmet";
    case "greaves":
      return "greaves";
    case "gauntlets":
      return "gauntlets";
    default:
      return null;
  }
}

export interface BuildProgress {
  definition: BuildDefinition;
  grade: BuildGrade;
  nickname: string | null;
  /** Cartas da peça no deck. */
  total: number;
  /** Cartas válidas para o próximo grau (ou grau III, se já III). */
  valid: number;
  /** Cartas pedidas no próximo grau. */
  needed: number;
  /** Aprimoramento mínimo do próximo grau. */
  percent: number;
  missing: number;
  /** Grau III também pede uma carta a 100%. */
  hasFull: boolean;
  nextGrade: 1 | 2 | 3;
}

function gradeOf(percents: number[]): BuildGrade {
  const at = (min: number) => percents.filter((p) => p >= min).length;
  if (at(70) >= 5 && at(100) >= 1) return 3;
  if (at(50) >= 4) return 2;
  if (at(30) >= 3) return 1;
  return 0;
}

export function evaluateBuilds(cards: NexianCard[]): BuildProgress[] {
  return BUILD_DEFINITIONS.map((definition) => {
    const percents = cards
      .filter((card) => buildPieceOf(card) === definition.piece)
      .map((card) => card.forge?.percent ?? 0)
      .sort((a, b) => b - a);
    const grade = gradeOf(percents);
    const nextGrade = (grade >= 3 ? 3 : grade + 1) as 1 | 2 | 3;
    const req = BUILD_REQUIREMENTS[nextGrade - 1];
    const valid = percents.filter((p) => p >= req.percent).length;
    const hasFull = percents.some((p) => p >= 100);
    const missing =
      Math.max(0, req.cards - valid) +
      (nextGrade === 3 && !hasFull && valid >= req.cards ? 1 : 0);
    return {
      definition,
      grade,
      nickname: grade > 0 ? definition.nicknames[grade - 1] : null,
      total: percents.length,
      valid,
      needed: req.cards,
      percent: req.percent,
      missing,
      hasFull,
      nextGrade,
    };
  });
}

/**
 * Build ativa do deck: sem secundária. Com escolha salva
 * naquele deck ela vale enquanto estiver conquistada; se
 * deixar de estar (deck editado), cai para a conquistada de
 * maior grau. Sem escolha, maior grau direto.
 */
export function activeBuild(
  cards: NexianCard[],
  chosenPiece?: BuildPiece | null
): BuildProgress | null {
  const conquered = evaluateBuilds(cards).filter((b) => b.grade > 0);
  if (chosenPiece) {
    const chosen = conquered.find(
      (b) => b.definition.piece === chosenPiece
    );
    if (chosen) return chosen;
  }
  const ranked = [...conquered].sort(
    (a, b) => b.grade - a.grade || b.valid - a.valid || b.total - a.total
  );
  return ranked[0] ?? null;
}

/** Exigência curta do próximo grau, p/ a linha da especialização. */
export function buildRequirementText(build: BuildProgress): string {
  if (build.grade >= 3) return "Grau III concluído";
  const { plural, article } = build.definition;
  const base = `Aprimore ${build.needed} ${plural} em ${build.percent}%`;
  return build.nextGrade === 3 ? `${base}, ${article} em 100%` : base;
}

/**
 * Nome exibido como rótulo (02/01): primeiro nome + alcunha
 * ativa ("Humberto, Defensor"). Sem alcunha, o nome salvo
 * inteiro, como antes. Não altera o nome salvo nem falas.
 */
export function displayNameWithNickname(
  name: string,
  nickname: string | null | undefined
): string {
  if (!nickname) return name;
  const first = name.trim().split(/\s+/)[0] || name;
  return `${first}, ${nickname}`;
}

export function buildGradeFor(
  cards: NexianCard[],
  piece: BuildPiece
): BuildGrade {
  return (
    evaluateBuilds(cards).find((b) => b.definition.piece === piece)
      ?.grade ?? 0
  );
}

export const GRADE_ROMAN = ["", "I", "II", "III"] as const;
