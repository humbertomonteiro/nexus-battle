import {
  TRAINING_DIFFICULTIES,
  expectedReward,
  opponentLevelForDifficulty,
  trainingDifficultyById,
} from "../services/TrainingDifficulty";
import { rollBattleDrop } from "../../data/BattleDrops";
import { rollVictoryCardDrop } from "../services/CardReward";

/**
 * Training difficulty (Humberto, 24/12): "quanto menor, menos drop."
 * Lower difficulty = weaker opponent and smaller rewards; higher
 * pays more XP, material and card chance.
 */
describe("training difficulty", () => {
  it("offers Fácil/Normal/Difícil/Elite in order", () => {
    expect(TRAINING_DIFFICULTIES.map((d) => d.label)).toEqual([
      "Fácil",
      "Normal",
      "Difícil",
      "Elite",
    ]);
  });

  it("opponent level rises with difficulty, never below 1", () => {
    const levels = TRAINING_DIFFICULTIES.map((d) =>
      opponentLevelForDifficulty(5, d)
    );
    expect(levels).toEqual([3, 5, 7, 9]);
    expect(opponentLevelForDifficulty(1, trainingDifficultyById("easy"))).toBe(1);
  });

  it("expected reward grows with difficulty on every axis", () => {
    const rewards = TRAINING_DIFFICULTIES.map(expectedReward);
    for (let i = 1; i < rewards.length; i++) {
      expect(rewards[i].xp).toBeGreaterThan(rewards[i - 1].xp);
      expect(rewards[i].materialChance).toBeGreaterThan(
        rewards[i - 1].materialChance
      );
      expect(rewards[i].cardChance).toBeGreaterThan(rewards[i - 1].cardChance);
    }
    // Normal is the old baseline; Fácil pays half.
    expect(rewards[1]).toEqual({
      xp: 80,
      coins: 30,
      materialChance: 65,
      materialQuantity: 1,
      cardChance: 26,
    });
    expect(rewards[0].xp).toBe(40);
    expect(rewards[3].materialQuantity).toBe(2);
  });

  it("unknown persisted id falls back to Normal", () => {
    expect(trainingDifficultyById("bogus").id).toBe("normal");
    expect(trainingDifficultyById(null).id).toBe("normal");
    expect(trainingDifficultyById("elite").id).toBe("elite");
  });

  it("material roll respects the chance multiplier", () => {
    // rng 0.5: inside Normal's 65%, outside Fácil's 32.5%.
    expect(rollBattleDrop("drakony", 1, () => 0.5)).not.toBeNull();
    expect(rollBattleDrop("drakony", 0.5, () => 0.5)).toBeNull();
    // Elite caps at 95%, never a guarantee.
    expect(rollBattleDrop("drakony", 1.45, () => 0.97)).toBeNull();
    expect(rollBattleDrop("drakony", 1.45, () => 0.9)).not.toBeNull();
  });

  it("card roll respects the chance multiplier", () => {
    // First rng call is the rarity roll: 0.20 = 20% lands in rare
    // (18–24) at Normal, but past Fácil's halved total (13%).
    const seq = (values: number[]) => {
      let i = 0;
      return () => values[Math.min(i++, values.length - 1)];
    };
    expect(rollVictoryCardDrop([], seq([0.2, 0]), 1)).not.toBeNull();
    expect(rollVictoryCardDrop([], seq([0.2, 0]), 0.5)).toBeNull();
    // Elite stretches the total to 65%: a 0.6 roll still drops.
    expect(rollVictoryCardDrop([], seq([0.6, 0]), 2.5)).not.toBeNull();
    expect(rollVictoryCardDrop([], seq([0.6, 0]), 1)).toBeNull();
  });
});
