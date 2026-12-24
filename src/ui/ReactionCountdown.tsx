import { useEffect, useRef, useState } from "react";
import styles from "../pages/BattleArena/BattleArena.module.css";

/**
 * Reaction timer (Humberto, 23/12): ~5 seconds to decide, shown as a
 * draining bar plus the seconds left. Expiring calls onExpire exactly
 * once (the hit lands); choosing in time unmounts this and the timer
 * is cleared — it never leaks into the next declared hit because the
 * parent keys it by the pending reaction id. Pauses while the tab is
 * hidden so a backgrounded phone does not eat the window.
 */
export default function ReactionCountdown({
  windowMs,
  onExpire,
}: {
  windowMs: number;
  onExpire: () => void;
}) {
  const [msLeft, setMsLeft] = useState(windowMs);
  const expireRef = useRef(onExpire);
  expireRef.current = onExpire;
  const firedRef = useRef(false);

  useEffect(() => {
    let remaining = windowMs;
    let lastTick = Date.now();
    let interval: ReturnType<typeof setInterval> | null = null;

    const tick = () => {
      const now = Date.now();
      remaining -= now - lastTick;
      lastTick = now;
      if (remaining <= 0) {
        setMsLeft(0);
        if (interval) clearInterval(interval);
        interval = null;
        if (!firedRef.current) {
          firedRef.current = true;
          expireRef.current();
        }
        return;
      }
      setMsLeft(remaining);
    };
    const start = () => {
      if (interval || firedRef.current) return;
      lastTick = Date.now();
      interval = setInterval(tick, 50);
    };
    const pause = () => {
      if (!interval) return;
      // Bank the elapsed slice before pausing.
      remaining -= Date.now() - lastTick;
      clearInterval(interval);
      interval = null;
      setMsLeft(Math.max(0, remaining));
    };
    const onVisibility = () => {
      if (document.hidden) pause();
      else start();
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (interval) clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [windowMs]);

  const fraction = Math.max(0, Math.min(1, msLeft / windowMs));
  return (
    <div
      className={styles.reactionCountdown}
      role="timer"
      aria-label={`Tempo de reação: ${(msLeft / 1000).toFixed(1)} segundos`}
      data-ms-left={Math.round(msLeft)}
    >
      <div className={styles.reactionCountdownTrack} aria-hidden="true">
        <div
          className={`${styles.reactionCountdownFill} ${
            fraction < 0.3 ? styles.reactionCountdownUrgent : ""
          }`}
          style={{ width: `${fraction * 100}%` }}
        />
      </div>
      <span className={styles.reactionCountdownText}>
        {(msLeft / 1000).toFixed(1)}s
      </span>
    </div>
  );
}
