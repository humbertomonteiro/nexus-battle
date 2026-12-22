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
