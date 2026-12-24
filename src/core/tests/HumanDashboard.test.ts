import { normalizeHumanGender } from "../entities/Human";
import { Player, type PlayerProps } from "../entities/Player";
import { Nexian } from "../entities/Nexian";
import { Nexians } from "../../data/NexiansData";
import { starterCards } from "../../data/NexianCards";
import { migrateSavedPlayer } from "../services/SaveMigration";

// Human on the dashboard (Humberto, 24/12): alchemist appearance
// chosen once, persisted, old saves choose on the dashboard.
function props(extra: Partial<PlayerProps> = {}): PlayerProps {
  const data = Nexians[0];
  return {
    id: "teste",
    name: "Berto",
    mana: 1,
    nexianSquad: [new Nexian(data)],
    nexiansAcquired: [data],
    cardsAcquired: starterCards,
    deckBattle: starterCards,
    bag: [],
    battleWins: 0,
    ...extra,
  };
}

describe("aparência do alquimista", () => {
  test("normaliza só masculino/feminino", () => {
    expect(normalizeHumanGender("male")).toBe("male");
    expect(normalizeHumanGender("female")).toBe("female");
    expect(normalizeHumanGender("outro")).toBeUndefined();
    expect(normalizeHumanGender(undefined)).toBeUndefined();
  });

  test("escolha persiste em props e DTO", () => {
    const player = new Player(props());
    expect(player.humanGender).toBeUndefined();
    player.setHumanGender("female");
    expect(player.toProps().humanGender).toBe("female");
    expect(player.toDTO().humanGender).toBe("female");
  });

  test("save antigo sem gênero migra sem gênero; com gênero mantém", () => {
    const base = { ...new Player(props()).toDTO() } as Record<string, unknown>;
    expect(migrateSavedPlayer(base).humanGender).toBeUndefined();
    expect(
      migrateSavedPlayer({ ...base, humanGender: "male" }).humanGender
    ).toBe("male");
  });
});
