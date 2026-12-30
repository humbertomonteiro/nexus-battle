import { AREN_ART, humanArt, playerHumanArt } from "../../ui/nexianArt";
import { Player } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { Nexians } from "../../data/NexiansData";
import { starterCards } from "../../data/NexianCards";
import { migrateSavedPlayer } from "../services/SaveMigration";

/**
 * Aren novo em todo o game (Humberto, 30/12): história, início,
 * batalha, header e perfil usam a MESMA arte; o Aren antigo
 * (alchemist-male) não é mais referenciado. O save guarda só o
 * gênero, então trocar a arte não quebra save nenhum.
 */
describe("Aren novo em todo o game", () => {
  it("história e jogador masculino usam a mesma arte", () => {
    expect(AREN_ART).toBe("/assets/historia/aren-voss.webp");
    expect(humanArt("Aren Voss")).toBe(AREN_ART);
    expect(playerHumanArt("male")).toBe(AREN_ART);
  });

  it("feminina continua a alquimista própria, sem Aren antigo", () => {
    expect(playerHumanArt("female")).toBe(
      "/assets/human/alchemist-female.webp",
    );
    expect(playerHumanArt("male")).not.toContain("alchemist-male");
    expect(playerHumanArt("female")).not.toContain("alchemist-male");
  });

  it("save antigo com gênero masculino migra intacto", () => {
    const base = {
      ...new Player({
        id: "teste",
        name: "HF",
        mana: 1,
        nexianSquad: [new Nexian(Nexians[0])],
        nexiansAcquired: [Nexians[0]],
        cardsAcquired: starterCards,
        deckBattle: starterCards,
        bag: [],
        battleWins: 0,
      }).toDTO(),
    } as Record<string, unknown>;
    const migrated = migrateSavedPlayer({ ...base, humanGender: "male" });
    expect(migrated.humanGender).toBe("male");
    expect(playerHumanArt(migrated.humanGender ?? "male")).toBe(AREN_ART);
  });
});
