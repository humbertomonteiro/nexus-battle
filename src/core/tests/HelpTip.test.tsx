import React, { act } from "react";
import { createRoot } from "react-dom/client";
import HelpTip from "../../ui/HelpTip";

/**
 * Padrão "?" (Humberto, 25/12): explicação longa fora da tela,
 * balão abre no toque e fecha fácil.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

async function render(): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <HelpTip label="Como funciona a forja">
        Explicação completa da forja.
      </HelpTip>
    );
  });
  return host;
}

describe("HelpTip", () => {
  test("explicação escondida até tocar no ?, fecha no Escape e no ✕", async () => {
    const host = await render();
    expect(host.textContent).not.toContain("Explicação completa");

    const button = host.querySelector<HTMLButtonElement>(
      'button[aria-label="Como funciona a forja"]'
    );
    expect(button?.textContent).toBe("?");
    await act(async () => button?.click());
    expect(host.textContent).toContain("Explicação completa");
    expect(button?.getAttribute("aria-expanded")).toBe("true");

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(host.textContent).not.toContain("Explicação completa");

    await act(async () => button?.click());
    const close = host.querySelector<HTMLButtonElement>(
      'button[aria-label="Fechar explicação"]'
    );
    await act(async () => close?.click());
    expect(host.textContent).not.toContain("Explicação completa");
  });
});
