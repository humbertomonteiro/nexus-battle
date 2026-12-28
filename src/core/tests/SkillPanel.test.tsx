import React, { act } from "react";
import { createRoot } from "react-dom/client";
import SkillPanel from "../../pages/Dashboard/components/DuoScreens/SkillPanel";
import { Nexian } from "../entities/Nexian";
import { Player, type PlayerProps } from "../entities/Player";
import { emptyEconomy } from "../services/Economy";
import { Nexians } from "../../data/NexiansData";

// Tela de habilidades (25/12): montar kit, subir grau com
// essência, trocar com cristal, explicação atrás do "?", DEV
// só no kit de teste.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

function makePlayer(
  materials: Record<string, number>,
  dev = false,
  skillSwapWarningDisabled = false
): Player {
  const template = JSON.parse(JSON.stringify(Nexians[0]));
  return new Player({
    id: "1",
    name: "Humberto",
    nexianSquad: [new Nexian(template)],
    deckBattle: [],
    mana: 0,
    bag: [],
    nexiansAcquired: [template],
    cardsAcquired: [],
    economy: { ...emptyEconomy(0), materials },
    devAllCards: dev,
    skillSwapWarningDisabled,
  });
}

async function render(player: Player) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  let current = player;
  const draw = async () => {
    await act(async () => {
      root.render(
        <SkillPanel
          player={current}
          createPlayer={(props: PlayerProps) => {
            current = new Player(props);
            void draw();
          }}
        />
      );
    });
  };
  await draw();
  return { host, getPlayer: () => current };
}

async function clickLabel(host: HTMLElement, label: string) {
  const button = [...host.querySelectorAll("button")].find(
    (candidate) => candidate.getAttribute("aria-label") === label
  );
  expect(button).toBeTruthy();
  await act(async () => {
    (button as HTMLButtonElement).click();
  });
}

async function clickText(host: HTMLElement, text: string) {
  const button = [...host.querySelectorAll("button")].find((candidate) =>
    candidate.textContent?.includes(text)
  );
  expect(button).toBeTruthy();
  await act(async () => {
    (button as HTMLButtonElement).click();
  });
}

describe("tela de habilidades", () => {
  test("mostra kit com nome categoria+elemento+raridade, grau no selo circular, só cooldown na placa, saldos e ícones dos elementos no título", async () => {
    const { host } = await render(
      makePlayer({ "elemental-essence": 5, "crystal-fire": 2 })
    );
    expect(host.textContent).toContain("Habilidades");
    expect(host.textContent).not.toContain("Monte o kit nos elementos de Ignis");
    expect(host.textContent).toContain("Essência Elemental×5");
    expect(host.textContent).toContain("Cristal de Fogo×2");
    expect(host.textContent).toContain("Cristal de Raio×0");
    expect(host.textContent).toContain("Projeção de Fogo");
    // Grau mora no selo circular meio fora do canto superior
    // direito (28/12); nome visível não repete o numeral.
    expect(host.querySelector('[data-grade-badge="1"]')).toBeTruthy();
    expect(host.querySelector('[data-grade-badge="3"]')).toBeTruthy();
    expect(host.querySelector('[data-grade-badge="4"]')).toBeTruthy();
    expect(host.querySelector('[aria-label="Grau IV"]')).toBeTruthy();
    // Nome carrega categoria+elemento+raridade (26/12);
    // comum sem a palavra da raridade, placa só com cooldown.
    expect(host.textContent).toContain("Campo de Fogo raro");
    expect(host.textContent).toContain("Revestimento de Fogo lendário");
    expect(host.textContent).not.toContain("RaridadeC");
    expect(host.textContent).not.toContain("GrauIV");
    expect(host.textContent).toContain("Cooldown");
    expect(host.textContent).toContain("Abre no estágio");
    // Título sem ? (26/12): ao lado, ícones dos elementos do
    // nexian; clicar mostra o efeito de cada elemento.
    expect(
      [...host.querySelectorAll("button")].some(
        (b) => b.getAttribute("aria-label") === "Como funcionam as habilidades do nexian"
      )
    ).toBe(false);
    await clickLabel(host, "Efeito de Fogo");
    expect(host.textContent).toContain("Fogo queima: 25% de chance");
    await clickLabel(host, "Efeito de Raio");
    expect(host.textContent).toContain("Raio eletrocuta: 20% de chance");
  });

  test("ícone de categoria ao lado do nome abre balão com nome e stat", async () => {
    const { host } = await render(makePlayer({}));
    // Categoria não fica escrita na placa; o ícone carrega a info.
    expect(host.textContent).not.toContain(
      "ATK elemental x2 + Crítico"
    );
    // Selos na mesma linha do nome.
    const categoryButton = [...host.querySelectorAll("button")].find(
      (b) => b.getAttribute("aria-label") === "Categoria Projeção"
    );
    const nameRow = categoryButton?.parentElement?.parentElement;
    expect(nameRow?.textContent).toContain("Projeção de Fogo");
    expect(nameRow?.textContent).not.toContain("Projeção de Fogo I");
    expect(nameRow?.textContent).not.toContain("Raridade");
    expect(nameRow?.textContent).toContain("Cooldown");
    await clickLabel(host, "Categoria Projeção");
    expect(host.textContent).toContain(
      "Projeção — ATK elemental x2 + Crítico."
    );
    // Balão diz qual ataque a categoria usa (26/12), para a
    // escolha de build física ou elemental ficar visível no kit.
    expect(host.textContent).toContain(
      "Usa ataque elemental — elemento e efeito."
    );
    await clickLabel(host, "Categoria Revestimento");
    expect(host.textContent).toContain(
      "Usa ataque físico — corpo e contato."
    );
    await clickLabel(host, "Categoria Campo");
    expect(host.textContent).toContain(
      "Sem dano direto — buff de área e efeito elemental."
    );
  });

  test("subir grau gasta essência e atualiza a tela", async () => {
    const { host, getPlayer } = await render(
      makePlayer({ "elemental-essence": 5 })
    );
    // Placa só com cooldown e dano; treino abre box abaixo da placa.
    expect(host.textContent).not.toContain("RaridadeC");
    expect(host.textContent).toContain("Cooldown");
    expect(host.textContent).toContain("Dano");
    await clickLabel(host, "Treinar Projeção de Fogo I");
    // Botão clicado fica ativo dentro do box (Humberto, 28/12).
    const trainToggle = [...host.querySelectorAll("button")].find(
      (b) => b.getAttribute("aria-label") === "Treinar Projeção de Fogo I"
    );
    const swapToggle = [...host.querySelectorAll("button")].find(
      (b) => b.getAttribute("aria-label") === "Trocar Projeção de Fogo I"
    );
    expect(trainToggle?.getAttribute("aria-pressed")).toBe("true");
    expect(trainToggle?.getAttribute("aria-expanded")).toBe("true");
    expect(swapToggle?.getAttribute("aria-pressed")).toBe("false");
    expect(host.textContent).toContain("Grau I Básico →");
    // Box abaixo da placa com botão fechar (26/12), sem popup.
    await clickLabel(host, "Fechar treino de Projeção de Fogo I");
    expect(host.textContent).not.toContain("Custo: 1 de Essência Elemental");
    await clickLabel(host, "Treinar Projeção de Fogo I");
    expect(host.textContent).toContain("Custo: 1 de Essência Elemental");
    // Sem "equipada": habilidade é do nexian (26/12); ? explica o bônus.
    expect(host.textContent).toContain("Bônus da habilidade:");
    expect(host.textContent).not.toContain("equipada");
    expect(host.textContent).not.toContain("Bônus equipado");
    await clickLabel(host, "O que é o bônus da habilidade");
    expect(host.textContent).toContain(
      "Esses valores somam no atributo base do nexian e valem em toda batalha."
    );
    await clickLabel(host, "Subir grau de Projeção de Fogo I");
    expect(host.textContent).toContain("Projeção de Fogo II por 1 de Essência Elemental");
    expect(getPlayer().realEconomy.materials["elemental-essence"]).toBe(4);
    expect(getPlayer().activeNexian.skillKit!.slots[0].grade).toBe(2);
    // Confirmar não fecha o box (26/12): buildar sem reabrir.
    expect(host.textContent).toContain("Grau máximo da raridade Comum");
    // Fecha só no botão da placa de novo ou no X.
    await clickLabel(host, "Treinar Projeção de Fogo II");
    expect(host.textContent).not.toContain("Grau máximo da raridade Comum");
  });

  test("trocar abre o formulário e confirma com cristal do elemento novo", async () => {
    const { host, getPlayer } = await render(
      makePlayer({ "crystal-lightning": 1 })
    );
    await clickLabel(host, "Trocar Projeção de Fogo I");
    const swapToggle = [...host.querySelectorAll("button")].find(
      (b) => b.getAttribute("aria-label") === "Trocar Projeção de Fogo I"
    );
    expect(swapToggle?.getAttribute("aria-pressed")).toBe("true");
    expect(host.textContent).toContain("Elemento novo");
    // Box de troca também fecha no botão (26/12).
    await clickLabel(host, "Fechar troca de Projeção de Fogo I");
    expect(host.textContent).not.toContain("Elemento novo");
    await clickLabel(host, "Trocar Projeção de Fogo I");
    expect(host.textContent).toContain("Categoria nova");
    await clickText(host, "Raio");
    await clickText(host, "Campo");
    await clickLabel(host, "Confirmar troca de Projeção de Fogo I");
    expect(host.textContent).toContain("Nova habilidade: Campo de Raio");
    // Confirmar não fecha o box (26/12): fecha só no X ou botão da placa.
    expect(host.textContent).toContain("Elemento novo");
    const closeSwap = [...host.querySelectorAll("button")].find((b) =>
      b.getAttribute("aria-label")?.startsWith("Fechar troca de Campo de Raio")
    );
    expect(closeSwap).toBeTruthy();
    await act(async () => {
      (closeSwap as HTMLButtonElement).click();
    });
    expect(host.textContent).not.toContain("Elemento novo");
    expect(getPlayer().activeNexian.skillKit!.slots[0].element).toBe("lightning");
    expect(
      getPlayer().realEconomy.materials["crystal-lightning"]
    ).toBeUndefined();
  });

  test("quantidade insuficiente avisa acima do botão, botão só Trocar/Treinar", async () => {
    const { host } = await render(makePlayer({}));
    await clickLabel(host, "Treinar Projeção de Fogo I");
    expect(host.textContent).toContain(
      "Essência Elemental insuficiente: você tem 0, precisa de 1."
    );
    // Ícone do item também no custo (26/12), sem descrição longa.
    const trainCostLine = [...host.querySelectorAll("span")].find((el) =>
      el.textContent?.startsWith("Custo: 1 de Essência Elemental")
    );
    expect(trainCostLine?.querySelector("svg")).toBeTruthy();
    // ? curto do box, à esquerda do fechar (26/12).
    await clickLabel(host, "Como funciona treinar habilidade");
    expect(host.textContent).toContain("Treinar sobe o grau da habilidade");
    const trainButton = [...host.querySelectorAll("button")].find(
      (b) => b.getAttribute("aria-label") === "Subir grau de Projeção de Fogo I"
    );
    expect(trainButton?.textContent?.trim()).toBe("Treinar");
    expect((trainButton as HTMLButtonElement).disabled).toBe(true);
    await clickLabel(host, "Trocar Projeção de Fogo I");
    // Custo acima do botão também na troca (26/12).
    expect(host.textContent).toContain("Custo: 1 Cristal de Fogo · você tem 0");
    const swapCostLine = [...host.querySelectorAll("span")].find((el) =>
      el.textContent?.startsWith("Custo: 1 Cristal de Fogo")
    );
    expect(swapCostLine?.querySelector("svg")).toBeTruthy();
    expect(host.textContent).toContain(
      "Cristal de Fogo insuficiente: você tem 0, precisa de 1."
    );
    await clickLabel(host, "Como funciona trocar habilidade");
    expect(host.textContent).toContain("Trocar substitui esta habilidade");
    const swapButton = [...host.querySelectorAll("button")].find(
      (b) => b.getAttribute("aria-label") === "Confirmar troca de Projeção de Fogo I"
    );
    expect(swapButton?.textContent?.trim()).toBe("Trocar");
    expect((swapButton as HTMLButtonElement).disabled).toBe(true);
  });


  test("trocar rara ou superior pede confirmação simples antes de resetar", async () => {
    const { host, getPlayer } = await render(
      makePlayer({ "crystal-fire": 2 })
    );
    await clickLabel(host, "Trocar Campo de Fogo raro III");
    expect(host.textContent).toContain("Custo: 1 Cristal de Fogo · você tem 2");
    await clickLabel(host, "Confirmar troca de Campo de Fogo raro III");
    expect(host.textContent).toContain("Tem certeza que quer trocar?");
    expect(host.textContent).toContain("Esta habilidade é rara ou superior.");
    expect(host.textContent).toContain("o grau volta para I");
    // Perguntar não gasta cristal nem troca a habilidade.
    expect(getPlayer().realEconomy.materials["crystal-fire"]).toBe(2);
    expect(getPlayer().activeNexian.skillKit!.slots[2].rarity).toBe("rare");
    expect(getPlayer().activeNexian.skillKit!.slots[2].grade).toBeGreaterThan(1);
    await clickLabel(host, "Cancelar troca de Campo de Fogo raro III");
    expect(host.textContent).not.toContain("Tem certeza que quer trocar?");
    expect(host.textContent).toContain("Elemento novo");
    await clickLabel(host, "Confirmar troca de Campo de Fogo raro III");
    await clickLabel(host, "Sim, trocar Campo de Fogo raro III");
    expect(host.textContent).toContain("Nova habilidade: Campo de Fogo");
    expect(getPlayer().activeNexian.skillKit!.slots[2].grade).toBe(1);
    expect(getPlayer().realEconomy.materials["crystal-fire"]).toBe(1);
    // Confirmar resolve a pergunta, mas o box de troca continua aberto.
    expect(host.textContent).not.toContain("Tem certeza que quer trocar?");
    expect(host.textContent).toContain("Elemento novo");
  });

  test("ícones de dano, bônus, cooldown e escolhas; não avisar de novo persiste no save", async () => {
    const { host, getPlayer } = await render(
      makePlayer({ "crystal-fire": 2, "elemental-essence": 5 })
    );
    // Placa sem ícones de cooldown, dano ou efeito; ícones só
    // nos boxes de treino/troca (correção dele, 26/12).
    const cooldownLabels = [...host.querySelectorAll("span")].filter(
      (el) => el.textContent?.trim() === "Cooldown"
    );
    expect(cooldownLabels.length).toBeGreaterThan(0);
    expect(cooldownLabels.every((el) => !el.querySelector("svg"))).toBe(true);
    const damageLabels = [...host.querySelectorAll("span")].filter(
      (el) => el.textContent?.trim() === "Dano"
    );
    expect(damageLabels.length).toBeGreaterThan(0);
    expect(damageLabels.every((el) => !el.querySelector("svg"))).toBe(true);
    const effectLines = [...host.querySelectorAll("span")].filter((el) =>
      el.textContent?.startsWith("Efeito:")
    );
    expect(effectLines.length).toBeGreaterThan(0);
    expect(
      effectLines.every((el) => !el.querySelector('[class*="inlineIcon"]'))
    ).toBe(true);
    expect(host.innerHTML).not.toContain("m12 3.5 2.6 5.3");

    // Treino: ícones também no comparativo.
    await clickLabel(host, "Treinar Projeção de Fogo I");
    const bonusLine = [...host.querySelectorAll("span")].find((el) =>
      el.textContent?.includes("Bônus da habilidade:")
    );
    expect(bonusLine?.querySelector("svg")).toBeTruthy();
    // Bônus usa a faísca do botão Habilidades do menu lateral.
    expect(bonusLine?.innerHTML).toContain("M12 3l1.8 5.7");
    // Grau no selo circular também na comparação do treino.
    expect(host.querySelector('[aria-label="Grau II"]')).toBeTruthy();
    const cooldownLine = [...host.querySelectorAll("span")].find((el) =>
      el.textContent?.includes("Cooldown 1 →")
    );
    expect(cooldownLine?.querySelector("svg")).toBeTruthy();

    // Troca: escolhas de elemento e categoria com ícone.
    await clickLabel(host, "Trocar Campo de Fogo raro III");
    const fireChip = [...host.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Fogo"
    );
    expect(fireChip?.querySelector("svg")).toBeTruthy();
    const fieldChip = [...host.querySelectorAll("button")].find(
      (b) => b.textContent?.trim() === "Campo"
    );
    expect(fieldChip?.querySelector("svg")).toBeTruthy();

    // Não avisar de novo: marca, confirma e a preferência entra
    // no save (DTO), sem garantia de elite nem custo em joias.
    await clickLabel(host, "Confirmar troca de Campo de Fogo raro III");
    expect(host.textContent).toContain("Não avisar de novo");
    const checkbox = host.querySelector(
      'input[type="checkbox"]'
    ) as HTMLInputElement;
    expect(checkbox).toBeTruthy();
    await act(async () => {
      checkbox.click();
    });
    await clickLabel(host, "Sim, trocar Campo de Fogo raro III");
    expect(getPlayer().skillSwapWarningDisabled).toBe(true);
    expect(getPlayer().toDTO().skillSwapWarningDisabled).toBe(true);
    expect(getPlayer().toProps().skillSwapWarningDisabled).toBe(true);

    // Próxima troca rara ou superior não pergunta mais.
    await clickLabel(host, "Trocar Revestimento de Fogo lendário IV");
    await clickLabel(host, "Confirmar troca de Revestimento de Fogo lendário IV");
    expect(host.textContent).not.toContain("Tem certeza que quer trocar?");
    expect(host.textContent).toContain("Nova habilidade: Revestimento de Fogo");
    expect(getPlayer().realEconomy.materials["crystal-fire"]).toBeUndefined();
  });

  test("DEV mostra ajustes de raridade/grau e não toca no kit real", async () => {
    const { host, getPlayer } = await render(makePlayer({}, true));
    expect(host.textContent).toContain("DEV kit de teste");
    await clickLabel(host, "DEV raridade Elite de Projeção de Fogo I");
    expect(getPlayer().activeNexian.effectiveSkillKit!.slots[0].rarity).toBe("elite");
    expect(getPlayer().activeNexian.skillKit!.slots[0].rarity).toBe("common");
  });
});
