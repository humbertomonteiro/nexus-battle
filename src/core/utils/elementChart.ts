import type { Element, NexianElement } from "../types/Types";

/**
 * Element advantage table (design v3, section 1): only the 9 guide
 * elements, each beats 2 and loses to 2. Advantage x1.25, disadvantage
 * x0.75, softened by the target's resistance. Fase 5.5: resistance
 * always counts -- it also shaves every elemental hit by half its
 * points in percent (resistance 10 = -5% elemental damage, capped
 * at -30%), so the stat and the human's points in it always matter.
 * Physical strikes are neutral and ignore resistance.
 */
export const ADVANTAGES: Record<NexianElement, NexianElement[]> = {
  fire: ["forest", "ice"],
  water: ["fire", "ice"],
  earth: ["lightning", "fire"],
  wind: ["earth", "darkness"],
  ice: ["wind", "water"],
  lightning: ["water", "wind"],
  forest: ["earth", "water"],
  light: ["darkness", "ice"],
  darkness: ["light", "lightning"],
};

export interface ElementMatchup {
  multiplier: number;
  label: string;
}

/** Which skill elements have advantage over the target's element. */
export function getWeaknesses(targetElement: NexianElement): NexianElement[] {
  return (Object.entries(ADVANTAGES) as [NexianElement, NexianElement[]][])
    .filter(([, targets]) => targets.includes(targetElement))
    .map(([attacker]) => attacker);
}

export function getElementMultiplier(
  skillElement: Element,
  targetElement: NexianElement,
  targetResistance: number = 0
): ElementMatchup {
  if (skillElement === "physical") return { multiplier: 1, label: "" };

  let baseMultiplier = 1;
  let label = "";

  if (ADVANTAGES[skillElement].includes(targetElement)) {
    baseMultiplier = 1.25;
    label = "Super eficaz!";
  } else if (ADVANTAGES[targetElement].includes(skillElement)) {
    baseMultiplier = 0.75;
    label = "Não é muito eficaz...";
  }

  const resistance = Math.min(75, Math.max(0, targetResistance));
  const softened =
    baseMultiplier === 1
      ? 1
      : 1 + (baseMultiplier - 1) * (1 - resistance / 100);
  const alwaysShave = 1 - Math.min(30, resistance / 2) / 100;

  return { multiplier: softened * alwaysShave, label };
}
