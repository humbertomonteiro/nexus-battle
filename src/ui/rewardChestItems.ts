import type { ReactNode } from "react";

/** Item do baú de recompensas (31/12): rank 0 comum, maior =
 * mais raro e sai por último. */
export interface RewardChestItem {
  name: string;
  quantity?: number;
  rank: number;
  icon: ReactNode;
}

export const REWARD_CHEST_MIN_ITEMS = 3;

export function sortChestItems(
  items: RewardChestItem[]
): RewardChestItem[] {
  return [...items].sort((a, b) => a.rank - b.rank);
}
