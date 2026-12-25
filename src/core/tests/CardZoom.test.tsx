import React, { act } from "react";
import { createRoot } from "react-dom/client";
import CardZoom from "../../ui/CardZoom";
import { cardByName } from "../../data/NexianCards";

/**
 * Zoom padrão do inventário (Humberto, 25/12): mesmo componente
 * na biblioteca, na forja e na montagem de deck -- nome, meta,
 * efeito escrito ao lado do card e extras abaixo; fecha no ✕,
 * no Escape e no fundo.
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
          meta="Comum · teto do alquimista 30%"
          effects={["+12% de ataque físico"]}
          onClose={() => {
            closes += 1;
          }}
        >
          <p>Em 100%: +4 no efeito principal</p>
        </CardZoom>
      );
    });

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute("aria-label")).toContain("Espada Curta");
    expect(document.body.textContent).toContain("Espada Curta · Forja 0%");
    expect(document.body.textContent).toContain("Comum · teto do alquimista 30%");
    expect(document.body.textContent).toContain("+12% de ataque físico");
    expect(document.body.textContent).toContain("Em 100%: +4 no efeito principal");

    const close = document.body.querySelector<HTMLButtonElement>(
      'button[aria-label="Fechar carta ampliada"]'
    );
    await act(async () => close?.click());
    expect(closes).toBe(1);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(closes).toBe(2);
  });
});
