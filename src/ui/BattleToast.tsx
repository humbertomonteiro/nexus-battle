import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import styles from "./BattleToast.module.css";

/**
 * Battle notice toast (Humberto, 27/12): a discreet but noticeable
 * box that slides in, stays a few seconds and leaves on its own —
 * icon + short text, never a paragraph and never blocking play.
 * Used for every notice that is hard to see mid-battle (Humberto,
 * 27/12): attacking again by speed, effects applied/removed/
 * expired/blocked/failed, heal and purification, passives,
 * reactions, dodge, counter, shield absorption, critical, break,
 * synergy, evolution, overload and not having enough mana.
 * Plain damage and materializing stay in the scene itself.
 */
export type BattleToastKind =
  | "speed"
  | "effect"
  | "mana"
  | "heal"
  | "danger"
  | "reaction"
  | "synergy"
  | "evolution";

export interface BattleToastData {
  id: number;
  kind: BattleToastKind;
  title: string;
  detail?: string;
  icon: ReactNode;
}

const KIND_CLASS: Record<BattleToastKind, string> = {
  speed: styles.toastSpeed,
  effect: styles.toastEffect,
  mana: styles.toastMana,
  heal: styles.toastHeal,
  danger: styles.toastDanger,
  reaction: styles.toastReaction,
  synergy: styles.toastSynergy,
  evolution: styles.toastEvolution,
};

export default function BattleToasts({
  toasts,
}: {
  toasts: BattleToastData[];
}) {
  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  return (
    <div className={styles.toastStack} aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            className={`${styles.toast} ${KIND_CLASS[toast.kind]}`}
            data-battle-toast={toast.kind}
            initial={
              reduced ? { opacity: 0 } : { opacity: 0, y: -14, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.97 }
            }
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
          >
            <span className={styles.toastOrb} aria-hidden="true">
              {toast.icon}
            </span>
            <span className={styles.toastBody}>
              <strong className={styles.toastTitle}>{toast.title}</strong>
              {toast.detail && (
                <small className={styles.toastDetail}>{toast.detail}</small>
              )}
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
