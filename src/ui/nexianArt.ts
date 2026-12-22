import type { SyntheticEvent } from "react";

/**
 * Nexian artwork: one medieval portrait per roster nexian, stage I and
 * the stage II evolution form (public/assets/nexians/<name>-stage-<n>.jpg).
 * Stages III+ reuse the stage II art until dedicated art exists.
 */
export function nexianArt(name: string, stage = 1): string {
  const slug = name.toLowerCase();
  const artStage = stage >= 2 ? 2 : 1;
  return `/assets/nexians/${slug}-stage-${artStage}.jpg`;
}

/** Graceful fallback: evolution art -> stage I art -> hide broken icon. */
export function handleNexianArtError(
  event: SyntheticEvent<HTMLImageElement>,
  name: string,
) {
  const img = event.currentTarget;
  const stageOne = nexianArt(name, 1);
  if (!img.src.endsWith(stageOne)) {
    img.src = stageOne;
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
  storm: "left",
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
