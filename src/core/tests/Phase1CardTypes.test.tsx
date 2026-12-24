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
  test("41 cartas: 10 armas, 5 escudos, 26 armaduras (4/7/9/6)", () => {
    expect(ALL_CARDS).toHaveLength(41);
    const byType = (t: string) => ALL_CARDS.filter((c) => c.cardType === t);
    expect(byType("weapon")).toHaveLength(10);
    expect(byType("weapon").filter((c) => !c.twoHanded)).toHaveLength(6);
    expect(byType("weapon").filter((c) => c.twoHanded)).toHaveLength(4);
    expect(byType("shield")).toHaveLength(5);
    expect(byType("armor")).toHaveLength(26);
    const bySubclass = (s: string) =>
      ALL_CARDS.filter((c) => c.armorSubclass === s);
    expect(bySubclass("helmet")).toHaveLength(4);
    expect(bySubclass("chestplate")).toHaveLength(7);
    expect(bySubclass("gauntlets")).toHaveLength(9);
    expect(bySubclass("greaves")).toHaveLength(6);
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
    expect(cardByName("Amuleto da Maré")!.armorSubclass).toBe("helmet");
    expect(cardByName("Manto da Ilusão")!.armorSubclass).toBe("chestplate");
    for (const name of [
      "Passos Sincronizados",
      "Botas de Impulso",
      "Grevas do Instinto",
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
    expect(stat("Elmo de Ferro", "resistanceElemental")).toBe(15);
    expect(stat("Coroa de Guerra", "accuracy")).toBe(12);
    expect(cardByName("Coroa de Guerra")!.modifiers?.humanAmplificationBonusPercent).toBe(4);
    expect(stat("Colete Elemental", "resistanceElemental")).toBe(15);
    expect(stat("Manoplas de Ferro", "resistanceElemental")).toBe(10);
    expect(stat("Perneiras de Ferro", "resistanceElemental")).toBe(15);
    expect(stat("Lente de Mira", "resistanceElemental")).toBe(5);
    expect(stat("Manto da Ilusão", "resistanceElemental")).toBe(10);
    expect(stat("Passos Sincronizados", "critical")).toBe(5);
    // Vínculo Maligno moved to gauntlets, where crit/elemental belong.
    const vinculo = cardByName("Vínculo Maligno")!;
    expect(vinculo.armorSubclass).toBe("gauntlets");
    expect(vinculo.slot).toBe("arms");
    expect(stat("Vínculo Maligno", "critical")).toBe(30);
  });

  test("corrompida é versão do tipo: cor própria, HP em vez de mana", () => {
    const corrupted = ALL_CARDS.filter(isCorruptedCard);
    expect(corrupted).toHaveLength(4);
    for (const card of corrupted) {
      expect(card.corrupted).toBe(true);
      expect(["weapon", "shield", "armor"]).toContain(card.cardType);
      expect(card.manaCost).toBe(0);
      expect(card.hpCostPercent).toBeGreaterThanOrEqual(25);
      expect(card.reactive).toBeFalsy();
    }
    expect(corrupted.map((c) => c.armorSubclass).sort()).toEqual(
      ["chestplate", "gauntlets", "gauntlets", "greaves"].sort()
    );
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
    "Alma Corrompida": "corrupted",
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
      { name: "Alma Corrompida", family: "corrupted", slot: "arms" },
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

describe("Fase 1 — slots SVG e carta corrompida", () => {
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
            effect({ slot: "arms", cardName: "Alma Corrompida" }),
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
        filled ? "corner" : "center"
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

  test("carta corrompida: selo de caveira e tipo/subclasse no rótulo", async () => {
    const alma = cardByName("Alma Corrompida")!;
    await act(async () => root.render(<Card card={alma} />));
    expect(
      container.querySelector('[aria-label="Versão corrompida"]')
    ).not.toBeNull();
    expect(container.innerHTML).toContain("Armadura · Manoplas corrompida");
    const lente = cardByName("Lente de Mira")!;
    await act(async () => root.render(<Card card={lente} />));
    expect(
      container.querySelector('[aria-label="Versão corrompida"]')
    ).toBeNull();
    expect(container.innerHTML).toContain("Armadura · Elmo");
  });
});
