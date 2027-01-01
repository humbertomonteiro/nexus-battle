import type { SyntheticEvent } from "react";

/**
 * Nexian artwork (public/assets/nexians/<name>-stage-<n>.*).
 * Fase 8 (Humberto, 28/12): Ignis has the full four-stage line --
 * approved new stage 1 and 4 arts, the former stage 1/2 arts now
 * stages 2/3. Other nexians keep stage I/II art (III+ reuse II)
 * until their stages are created one at a time.
 *
 * Fase 11 (29/12): Amber, Tharok e Storm ganharam a linha de
 * 4 estágios aprovada (Storm só ganha asas no estágio 3) e o
 * Drakony Fugitivo a arte do estágio 2, recortadas das folhas
 * aprovadas. Ignis is the style test for the new art direction (Humberto, 23/12):
 * transparent cutout WebP in the angular, faceted design language of
 * his reference — red, winged, cloth scarf/sash and NATURAL scale
 * plates only, never forged armor (real armor comes from cards).
 * The other nexians keep the painted JPG portraits until he
 * approves the style.
 */
const CUTOUT_ART = new Set(["ignis", "amber", "tharok", "storm", "drakony fugitivo", "drakony desconhecido", "drakony"]);

/**
 * Proporção por pose (Humberto, 31/12): o dragão inimigo em
 * batalha está numa pose diferente (quadrúpede deitado, arte
 * larga de aspecto ~2) e ficava pequeno no palco alto pensado
 * para pose em pé (aspecto ~0,7). Cada pose tem escala própria
 * para o nexian ocupar o palco do mesmo jeito.
 */
const WIDE_POSE = new Set(["drakony fugitivo", "drakony desconhecido", "drakony"]);

export function nexianPoseWide(name: string): boolean {
  return WIDE_POSE.has(name.toLowerCase());
}

/** Escala CSS da figura no palco (token --nexian-pose-wide-scale). */
export function nexianPoseScaleVar(name: string): string {
  return nexianPoseWide(name) ? "var(--nexian-pose-wide-scale)" : "1";
}

export function hasCutoutArt(name: string): boolean {
  return CUTOUT_ART.has(name.toLowerCase());
}

export function nexianArt(name: string, stage = 1): string {
  const slug = name.toLowerCase();
  if (slug === "drakony fugitivo" || slug === "drakony desconhecido" || slug === "drakony")
    return "/assets/historia/drakony-fugitivo-stage-2.webp";
  const artStage = CUTOUT_ART.has(slug)
    ? Math.max(1, Math.min(4, Math.floor(stage) || 1))
    : stage >= 2
      ? 2
      : 1;
  const ext = CUTOUT_ART.has(slug) ? "webp" : "jpg";
  return `/assets/nexians/${slug}-stage-${artStage}.${ext}`;
}

/**
 * Graceful fallback: a missing Ignis stage WebP (binary art patch
 * not applied yet) falls back to the stage 2 WebP that already
 * exists -- Ignis never disappears. Other cutouts try the
 * same-stage JPG, then stage I JPG, then hide the broken icon.
 */
export function handleNexianArtError(
  event: SyntheticEvent<HTMLImageElement>,
  name: string,
) {
  const img = event.currentTarget;
  const slug = name.toLowerCase();
  const stageMatch = img.src.match(/-stage-(\d)\.(webp|jpg)$/);
  const stage = stageMatch ? Number(stageMatch[1]) : 1;
  const ext = stageMatch ? stageMatch[2] : "jpg";
  if (ext === "webp" && slug === "ignis" && stage !== 2) {
    img.src = `/assets/nexians/${slug}-stage-2.webp`;
  } else if (ext === "webp") {
    img.src = `/assets/nexians/${slug}-stage-${stage}.jpg`;
  } else if (stage !== 1) {
    img.src = `/assets/nexians/${slug}-stage-1.jpg`;
  } else {
    img.style.visibility = "hidden";
  }
}

/**
 * Native facing of each portrait (checked on the stage I and II contact
 * sheets, 2026-12-22): most arts look right, but Storm, Jeneryn and
 * Sylphira are born looking left and Varkoth faces the viewer.
 * The arena normalizes by side — player (left) must look right,
 * opponent (right) must look left — flipping only when the art's
 * native facing points away from the rival. (The old always-flip of
 * the opponent turned Storm's back to Ignis in Humberto's photo.)
 */
const ART_FACING: Record<string, "left" | "right" | "front"> = {
  ignis: "right",
  storm: "right",
  amber: "right",
  tharok: "right",
  "drakony fugitivo": "right",
  "drakony desconhecido": "right",
  drakony: "right",
  lykara: "right",
  jeneryn: "left",
  sylphira: "left",
  harold: "right",
  nerys: "right",
  varkoth: "front",
  mentis: "right",
};

export function shouldFlipArt(
  name: string,
  side: "player1" | "player2",
): boolean {
  const facing = ART_FACING[name.toLowerCase()] ?? "right";
  if (facing === "front") return false;
  return side === "player1" ? facing === "left" : facing === "right";
}

/**
 * Aren novo (Humberto, 30/12): uma arte só em todo o game --
 * história, início, batalha, header e perfil. O Aren antigo
 * (alchemist-male) saiu; ninguém referencia mais aquele arquivo.
 */
export const AREN_ART = "/assets/historia/aren-voss.webp";

/** Humanos da história (Fase 11): Aren, Ronan, Mira, Kael e Edran. */
const HUMAN_ART: Record<string, string> = {
  "Aren Voss": AREN_ART,
  "Ronan Vale": "/assets/historia/ronan-vale.webp",
  "Mira Sonem": "/assets/historia/mira-sonem.webp",
  "Kael Adller": "/assets/historia/kael-adller.webp",
  "Edran Veyl": "/assets/historia/edran-veyl.webp",
};

export function humanArt(name: string | null | undefined): string | null {
  return name ? (HUMAN_ART[name] ?? null) : null;
}

/**
 * Arte do humano do jogador: o masculino É o Aren (mesma arte da
 * história); a feminina continua a alquimista própria dela. O save
 * guarda só o gênero -- trocar a arte não mexe em save nenhum.
 */
export function playerHumanArt(gender: "male" | "female"): string {
  return gender === "male" ? AREN_ART : "/assets/human/alchemist-female.webp";
}
