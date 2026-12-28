import type { ReactNode } from "react";
import { BagIcon, HumanIcon, MapIcon, NexianIcon, SwordsIcon } from "./icons";

/** Áreas do rail fixo (Humberto, 28/12), na ordem dos atalhos 1-5. */
export type GameArea = "home" | "battle" | "alchemist" | "nexian" | "inventory";

export const GAME_AREAS: {
  id: GameArea;
  label: string;
  icon: ReactNode;
  shortcut: string;
}[] = [
  { id: "home", label: "INÍCIO", icon: <MapIcon size={22} />, shortcut: "1" },
  { id: "battle", label: "BATALHA", icon: <SwordsIcon size={22} />, shortcut: "2" },
  { id: "alchemist", label: "ALQUIMISTA", icon: <HumanIcon size={22} />, shortcut: "3" },
  { id: "nexian", label: "NEXIAN", icon: <NexianIcon size={22} />, shortcut: "4" },
  { id: "inventory", label: "INVENTÁRIO", icon: <BagIcon size={22} />, shortcut: "5" },
];
