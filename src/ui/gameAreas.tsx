import type { ReactNode } from "react";
import { BagIcon, HumanIcon, MapIcon, NexianIcon } from "./icons";

/**
 * Áreas do rail fixo (Humberto, 28/12), na ordem dos atalhos
 * 1-4. Batalha saiu do rail: o botão dela mora no menu da
 * direita do início.
 */
export type GameArea = "home" | "alchemist" | "nexian" | "inventory";

export const GAME_AREAS: {
  id: GameArea;
  label: string;
  icon: ReactNode;
  shortcut: string;
}[] = [
  { id: "home", label: "INÍCIO", icon: <MapIcon size={22} />, shortcut: "1" },
  { id: "alchemist", label: "ALQUIMISTA", icon: <HumanIcon size={22} />, shortcut: "2" },
  { id: "nexian", label: "NEXIAN", icon: <NexianIcon size={22} />, shortcut: "3" },
  { id: "inventory", label: "INVENTÁRIO", icon: <BagIcon size={22} />, shortcut: "4" },
];
