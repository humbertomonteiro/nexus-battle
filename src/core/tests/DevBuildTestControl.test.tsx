import React, { act } from "react";
import { createRoot } from "react-dom/client";
import DeckPanel from "../../pages/Dashboard/components/DuoScreens/DeckPanel";
import { Nexian } from "../entities/Nexian";
import { Player } from "../entities/Player";
import { Nexians } from "../../data/NexiansData";
import { starterCards } from "../../data/NexianCards";
import { emptyEconomy } from "../services/Economy";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makePlayer(devAllCards: boolean): Player {
  return new Player({
    id: "1",
    name: "Humberto Araújo",
    nexianSquad: [new Nexian(Nexians[0])],
    deckBattle: starterCards,
    mana: 0,
    bag: [],
    nexiansAcquired: [],
    cardsAcquired: starterCards,
    humanGender: "male",
    economy: emptyEconomy(0),
    devAllCards,
  });
}

async function render(player: Player): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<DeckPanel player={player} createPlayer={() => {}} />);
  });
  return host;
}

const button = (text: string) =>
  [...document.querySelectorAll("button")].find(
    (item) => item.textContent?.trim() === text
  ) as HTMLButtonElement | undefined;

describe("painel DEV de builds na aba Decks", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    window.localStorage.removeItem("nexus-story-tutorial");
  });

  test("só aparece com DEV ligado", async () => {
    await render(makePlayer(false));
    expect(document.querySelector("[data-dev-build-test]")).toBeNull();

    document.body.innerHTML = "";
    await render(makePlayer(true));
    expect(document.querySelector("[data-dev-build-test]")).toBeTruthy();
    expect(document.body.textContent).toContain("Teste DEV de builds");
  });

  test("escolher peça/grau, aplicar e limpar", async () => {
    const player = makePlayer(true);
    await render(player);

    await act(async () => button("Arma")!.click());
    await act(async () => button("III")!.click());
    expect(document.body.textContent).toContain("O Aniquilador");

    await act(async () => button("Aplicar teste")!.click());
    expect(player.devBuildTest).toMatchObject({ piece: "weapon", grade: 3 });
    expect(document.body.textContent).toContain(
      "Ativo: O Aniquilador · grau III"
    );
    expect(document.body.textContent).toContain("Humberto, O Aniquilador");

    await act(async () => button("Limpar teste")!.click());
    expect(player.devBuildTest).toBeNull();
    expect(document.body.textContent).toContain(
      "Escolha peça e grau, aplique e entre no treino."
    );
  });
});
