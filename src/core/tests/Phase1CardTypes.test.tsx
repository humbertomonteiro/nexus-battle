import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import Card from "../../components/Card";
import { ALL_CARDS, cardByName } from "../../data/NexianCards";
import {
  ARMOR_ATTRIBUTE_MAP,
  ARMOR_SUBCLASS_SLOT,
  AMPLIFICATION_SUBCLASSES,
  isCorruptedCard,
} from "../types/CardsTypes";
import { migrateCard, migrateSavedPlayer } from "../services/SaveMigration";
import EquipmentSlots from "../../pages/BattleArena/EquipmentSlots";
import type { ActiveEffect } from "../types/EffectTypes";

// Fase 1 (Humberto, 23/12): cards are weapon, shield or armor only.
// Armor subclasses helmet/chestplate/gauntlets/greaves with his
// attribute map; movement/perception is gone (perception became
// helmets, movement greaves/chestplate); corrupted is a version of
// these types with its own color, paying HP instead of mana and
// never self-destructing. Six slots carry a worked medieval SVG:
// large in the center when empty, top-left corner when filled.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

describe("Fase 1 — três tipos, subclasses de armadura", () => {
  test("56 cartas: 13 armas, 6 escudos, 37 armaduras (7/9/12/9)", () => {
    expect(ALL_CARDS).toHaveLength(56);
    const byType = (t: string) => ALL_CARDS.filter((c) => c.cardType === t);
    expect(byType("weapon")).toHaveLength(13);
    expect(byType("weapon").filter((c) => !c.twoHanded)).toHaveLength(9);
    expect(byType("weapon").filter((c) => c.twoHanded)).toHaveLength(4);
    expect(byType("shield")).toHaveLength(6);
    expect(byType("armor")).toHaveLength(37);
    const bySubclass = (s: string) =>
      ALL_CARDS.filter((c) => c.armorSubclass === s);
    expect(bySubclass("helmet")).toHaveLength(7);
    expect(bySubclass("chestplate")).toHaveLength(9);
    expect(bySubclass("gauntlets")).toHaveLength(12);
    expect(bySubclass("greaves")).toHaveLength(9);
    // No old family survives anywhere on the cards.
    for (const card of ALL_CARDS) {
      expect(
        (card as unknown as Record<string, unknown>).family
      ).toBeUndefined();
      if (card.cardType === "armor") {
        expect(card.armorSubclass).toBeDefined();
        expect(card.slot).toBe(ARMOR_SUBCLASS_SLOT[card.armorSubclass!]);
      } else {
        expect(card.armorSubclass).toBeUndefined();
      }
    }
  });

  test("percepção virou elmo; movimento virou perneiras/peitoral", () => {
    expect(cardByName("Lente de Mira")!.armorSubclass).toBe("helmet");
    expect(cardByName("Amuleto da Mira")!.armorSubclass).toBe("helmet");
    expect(cardByName("Manto Reforçado")!.armorSubclass).toBe("chestplate");
    for (const name of [
      "Passos Sincronizados",
      "Botas de Impulso",
      "Grevas Velozes",
      "Propulsor Sônico",
    ]) {
      expect(cardByName(name)!.armorSubclass).toBe("greaves");
    }
  });

  test("mapa de atributos por subclasse (positivos); debuff é preço", () => {
    for (const card of ALL_CARDS) {
      if (card.cardType !== "armor") continue;
      const allowed = ARMOR_ATTRIBUTE_MAP[card.armorSubclass!];
      for (const change of card.statsChanges) {
        if (change.value > 0) {
          expect({ card: card.name, stat: change.stat, allowed }).toEqual(
            expect.objectContaining({
              allowed: expect.arrayContaining([change.stat]),
            })
          );
        }
      }
      // Human amplification only on helmet/chestplate (Fase 3:
      // converted from guard, 1 guard = +2%).
      if ((card.modifiers?.humanAmplificationBonusPercent ?? 0) > 0) {
        expect(AMPLIFICATION_SUBCLASSES).toContain(card.armorSubclass);
      }
    }
    // The converted pieces, at the same magnitude as before.
    const stat = (name: string, key: string) =>
      cardByName(name)!.statsChanges.find((c) => c.stat === key)?.value;
    expect(stat("Elmo de Ferro", "resistance")).toBe(3);
    expect(stat("Coroa de Guerra", "accuracy")).toBe(16);
    expect(stat("Coroa de Guerra", "critical")).toBe(2);
    expect(stat("Colete Elemental", "resistance")).toBe(3);
    expect(stat("Manoplas de Ferro", "physicalAtk")).toBe(6);
    // Perneira sem debuff de velocidade (30/12): só dá vel.
    expect(stat("Perneiras de Ferro", "vel")).toBe(5);
    expect(stat("Lente de Mira", "accuracy")).toBe(12);
    expect(stat("Manto Reforçado", "resistance")).toBe(4);
    expect(stat("Passos Sincronizados", "vel")).toBe(6);
    // Vínculo Maligno: manopla elemental + resistência (26/12).
    const vinculo = cardByName("Vínculo Maligno")!;
    expect(vinculo.armorSubclass).toBe("gauntlets");
    expect(vinculo.slot).toBe("arms");
    expect(stat("Vínculo Maligno", "resistance")).toBe(3);
  });

  test("biológica é versão do tipo: cor própria, HP em vez de mana", () => {
    const corrupted = ALL_CARDS.filter(isCorruptedCard);
    expect(corrupted).toHaveLength(19);
    for (const card of corrupted) {
      expect(card.corrupted).toBe(true);
      expect(["weapon", "shield", "armor"]).toContain(card.cardType);
      expect(card.manaCost).toBe(0);
      expect(card.hpCostPercent).toBeGreaterThanOrEqual(15);
      if (card.cardType !== "shield") expect(card.reactive).toBeFalsy();
    }
    // Três categorias (26/12): 6 raça, 9 elemento, 4 híbridas.
    const byKind = (k: string) =>
      corrupted.filter((c) => c.biological?.kind === k);
    expect(byKind("people")).toHaveLength(6);
    expect(byKind("element")).toHaveLength(9);
    expect(byKind("hybrid")).toHaveLength(4);
  });

  test("escudo continua o único reativo; arma mantém uma/duas mãos", () => {
    for (const card of ALL_CARDS) {
      if (card.reactive) expect(card.cardType).toBe("shield");
      if (card.cardType === "shield") {
        expect(card.reactive).toBe(true);
        expect(card.resistancePool).toBeGreaterThan(0);
      }
      if (card.twoHanded) expect(card.cardType).toBe("weapon");
    }
  });
});

describe("Fase 1 — migração de save sem perder nada", () => {
  const OLD_FAMILY: Record<string, string> = {
    "Espada Curta": "oneHandWeapon",
    "Espada Colossal": "twoHandWeapon",
    "Escudo de Ferro": "shield",
    "Elmo de Ferro": "armor",
    "Lente de Mira": "movement",
    "Passos Sincronizados": "movement",
    "Alma Biológica": "corrupted",
    "Vínculo Maligno": "corrupted",
  };

  test("save antigo (family) converte carta a carta, cópias e deck", () => {
    // Every one of the 41, in the old save shape, plus extra copies.
    const oldCollection = [
      ...ALL_CARDS.map((c) => ({
        name: c.name,
        family: OLD_FAMILY[c.name] ?? "armor",
        slot: c.slot,
      })),
      { name: "Lente de Mira", family: "movement", slot: "head" },
      { name: "Alma Biológica", family: "corrupted", slot: "arms" },
    ];
    const oldDeck = [
      { name: "Lente de Mira", family: "movement", slot: "head" },
      { name: "Vínculo Maligno", family: "corrupted", slot: "head" },
      { name: "Espada Curta", family: "oneHandWeapon", slot: "rightHand" },
    ];
    const migrated = migrateSavedPlayer({
      cardsAcquired: oldCollection,
      deckBattle: oldDeck,
      nexianSquad: [{ name: "Ignis" }],
    } as Record<string, unknown>);
    expect(migrated.cardsAcquired).toHaveLength(oldCollection.length);
    expect(migrated.deckBattle.map((c: { name: string }) => c.name)).toEqual([
      "Lente de Mira",
      "Vínculo Maligno",
      "Espada Curta",
    ]);
    const lente = migrated.cardsAcquired.find(
      (c: { name: string }) => c.name === "Lente de Mira"
    );
    expect(lente!.cardType).toBe("armor");
    expect(lente!.armorSubclass).toBe("helmet");
    const vinculo = migrated.deckBattle[1];
    expect(vinculo.corrupted).toBe(true);
    expect(vinculo.armorSubclass).toBe("gauntlets");
    // Each old card maps to itself (names/ids unchanged).
    for (const card of ALL_CARDS) {
      expect(migrateCard({ name: card.name, family: "movement" })?.name).toBe(
        card.name
      );
    }
  });
});

describe("Fase 1 — slots SVG e carta biológica", () => {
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

  const effect = (partial: Partial<ActiveEffect>): ActiveEffect =>
    ({
      name: "[Card] X",
      target: "self",
      duration: 4,
      remainingTurns: 3,
      statsChanges: [],
      description: "",
      chance: 100,
      ...partial,
    }) as ActiveEffect;

  test("6 slots: SVG no centro vazio, canto superior esquerdo preenchido", async () => {
    await act(async () =>
      root.render(
        <EquipmentSlots
          side="player1"
          label="Equipamentos · Ignis"
          equipment={[
            effect({ slot: "head", cardName: "Lente de Mira" }),
            effect({
              slot: "leftHand",
              cardName: "Escudo de Ferro",
              resistance: 24,
              resistanceMax: 24,
            }),
            effect({ slot: "arms", cardName: "Alma Biológica" }),
          ]}
          onSelect={() => undefined}
        />
      )
    );
    const slots = container.querySelectorAll("[data-slot]");
    expect([...slots].map((el) => el.getAttribute("data-slot"))).toEqual([
      "head",
      "chest",
      "arms",
      "legs",
      "leftHand",
      "rightHand",
    ]);
    for (const slot of slots) {
      const glyph = slot.querySelector("[data-glyph-position]");
      expect(glyph).not.toBeNull();
      expect(glyph!.querySelector("svg")).not.toBeNull();
      const filled = slot.getAttribute("data-filled") === "true";
      expect(glyph!.getAttribute("data-glyph-position")).toBe(
        filled ? "bottom-center" : "center"
      );
    }
    expect(
      container.querySelector('[data-slot="head"]')!.textContent
    ).toContain("Lente de Mira");
    expect(
      container.querySelector('[data-slot="chest"]')!.textContent
    ).toContain("Peitoral");
    expect(
      container.querySelector('[data-slot="rightHand"]')!.textContent
    ).toContain("Mão direita");
    // Filled slots carry a miniature of the card itself; empty
    // slots keep only the centered glyph + label.
    expect(
      container.querySelector('[data-slot-miniature="Lente de Mira"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot-miniature="Escudo de Ferro"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-slot="chest"] [data-slot-miniature]')
    ).toBeNull();
    // Shield resistance and rounds counter stay visible over it.
    const shield = container.querySelector('[data-slot="leftHand"]')!;
    expect(shield.textContent).toContain("24/24");
    expect(shield.textContent).toContain("3");
  });

  test("hover no slot preenchido pede o preview do card inteiro", async () => {
    const hovered: string[] = [];
    await act(async () =>
      root.render(
        <EquipmentSlots
          side="player2"
          label="Equipamentos · Storm"
          equipment={[effect({ slot: "head", cardName: "Lente de Mira" })]}
          onSelect={() => undefined}
          onHoverCard={(card) => hovered.push(card.name)}
          onHoverEnd={() => hovered.push("end")}
        />
      )
    );
    const slot = container.querySelector('[data-slot="head"]')!;
    await act(async () => {
      slot.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });
    expect(hovered).toContain("Lente de Mira");
  });

  test("carta biológica: selo de identidade raça+elemento, sem caveira, e tipo/subclasse no rótulo", async () => {
    const alma = cardByName("Alma Biológica")!;
    await act(async () => root.render(<Card card={alma} />));
    const badge = container.querySelector('[aria-label="Versão biológica"]');
    expect(badge).not.toBeNull();
    // Alma Biológica is hybrid Drakony + Fogo: both identity icons.
    expect(badge!.getAttribute("data-bio-people")).toBe("drakony");
    expect(badge!.getAttribute("data-bio-element")).toBe("fire");
    expect(badge!.querySelectorAll("svg").length).toBe(2);
    expect(container.innerHTML).toContain("Armadura · Manoplas biológica");
    const lente = cardByName("Lente de Mira")!;
    await act(async () => root.render(<Card card={lente} />));
    expect(
      container.querySelector('[aria-label="Versão biológica"]')
    ).toBeNull();
    expect(container.innerHTML).toContain("Armadura · Elmo");
  });
});
