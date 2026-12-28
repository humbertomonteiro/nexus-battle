import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import Card from "../../components/Card";
import { ALL_CARDS } from "../../data/NexianCards";
import { nexianArt, hasCutoutArt } from "../../ui/nexianArt";

// Ignis style test + reaction seal (Humberto, 23/12): transparent
// cutout art only for Ignis; reaction is an SVG seal, never text.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("arte recortada do Ignis", () => {
  it("Ignis usa WebP transparente nos quatro estágios (Fase 8)", () => {
    expect(nexianArt("Ignis", 1)).toBe("/assets/nexians/ignis-stage-1.webp");
    expect(nexianArt("Ignis", 2)).toBe("/assets/nexians/ignis-stage-2.webp");
    expect(nexianArt("Ignis", 3)).toBe("/assets/nexians/ignis-stage-3.webp");
    expect(nexianArt("Ignis", 4)).toBe("/assets/nexians/ignis-stage-4.webp");
    expect(hasCutoutArt("Ignis")).toBe(true);
  });

  it("outros nexians mantêm o JPG pintado", () => {
    expect(nexianArt("Storm", 1)).toBe("/assets/nexians/storm-stage-1.jpg");
    expect(hasCutoutArt("Storm")).toBe(false);
  });
});

describe("selo de reação em SVG", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  it("escudo reativo mostra o selo SVG, sem escrita REAÇÃO", async () => {
    const shield = ALL_CARDS.find((c) => c.reactive);
    expect(shield).toBeDefined();
    await act(async () => root.render(<Card card={shield!} />));
    const seal = container.querySelector('[aria-label="Carta de reação"]');
    expect(seal).not.toBeNull();
    expect(seal!.querySelector("svg")).not.toBeNull();
    expect(container.textContent).not.toContain("REAÇÃO");
  });

  it("carta comum não mostra selo", async () => {
    const plain = ALL_CARDS.find((c) => !c.reactive);
    await act(async () => root.render(<Card card={plain!} />));
    expect(
      container.querySelector('[aria-label="Carta de reação"]'),
    ).toBeNull();
  });
});
