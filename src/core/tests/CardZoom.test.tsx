import React, { act } from "react";
import { createRoot } from "react-dom/client";
import CardZoom from "../../ui/CardZoom";
import { cardByName } from "../../data/NexianCards";

/**
 * Zoom reutilizável (Humberto, 25/12): card ampliado com os
 * detalhes na lateral, fecha no ✕, no Escape e no fundo.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe("CardZoom", () => {
  test("mostra card, título e detalhes; fecha no ✕ e no Escape", async () => {
    const card = cardByName("Espada Curta")!;
    let closes = 0;
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <CardZoom
          card={card}
          heading="Espada Curta · Forja 0%"
          onClose={() => {
            closes += 1;
          }}
        >
          <p>Efeito detalhado do card.</p>
        </CardZoom>
      );
    });

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute("aria-label")).toContain("Espada Curta");
    expect(document.body.textContent).toContain("Espada Curta · Forja 0%");
    expect(document.body.textContent).toContain("Efeito detalhado do card.");

    const close = document.body.querySelector<HTMLButtonElement>(
      'button[aria-label="Fechar card ampliado"]'
    );
    await act(async () => close?.click());
    expect(closes).toBe(1);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(closes).toBe(2);
  });
});
