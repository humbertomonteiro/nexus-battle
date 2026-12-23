import type { SyntheticEvent } from "react";

/**
 * Nexian artwork: stage I and the stage II evolution form
 * (public/assets/nexians/<name>-stage-<n>.*). Stages III+ reuse the
 * stage II art until dedicated art exists.
 *
 * Ignis is the style test for the new art direction (Humberto, 23/12):
 * transparent cutout WebP in the angular, faceted design language of
 * his reference — red, winged, cloth scarf/sash and NATURAL scale
 * plates only, never forged armor (real armor comes from cards) — and
 * a stage II with a genuinely altered structure. The other nexians
 * keep the painted JPG portraits until he approves the style. Without
 * the binary patch the cutout 404s and falls back to the old JPG.
 */
const CUTOUT_ART = new Set(["ignis"]);

export function hasCutoutArt(name: string): boolean {
  return CUTOUT_ART.has(name.toLowerCase());
}

export function nexianArt(name: string, stage = 1): string {
  const slug = name.toLowerCase();
  const artStage = stage >= 2 ? 2 : 1;
  const ext = CUTOUT_ART.has(slug) ? "webp" : "jpg";
  return `/assets/nexians/${slug}-stage-${artStage}.${ext}`;
}

/**
 * Graceful fallback: cutout WebP -> same-stage JPG -> stage I JPG ->
 * hide broken icon. Keeps the game whole before the art patch lands.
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
  if (ext === "webp") {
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
