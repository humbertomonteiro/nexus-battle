import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

/**
 * Pressionar para ver detalhes (Humberto, 27/12 noite): no
 * mobile, clicar seleciona direto em toda mostrador — a única
 * forma de ver detalhes é pressionar e segurar; soltou,
 * fechou, e o clique do soltar é engolido para não selecionar.
 * Desktop continua no hover. Um hook só para decks, aprimorar,
 * batalha e receitas: nada de segurar reinventado por tela.
 */
export function usePressPreview<T>() {
  const [pressItem, setPressItem] = useState<T | null>(null);
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const suppressClickUntil = useRef(0);

  const cancelTimer = () => {
    if (timer.current != null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    start.current = null;
  };

  // Soltou em qualquer lugar, fechou.
  useEffect(() => {
    if (pressItem == null) return;
    const close = () => {
      if (fired.current)
        suppressClickUntil.current = Date.now() + 700;
      setPressItem(null);
    };
    window.addEventListener("pointerup", close);
    window.addEventListener("pointercancel", close);
    return () => {
      window.removeEventListener("pointerup", close);
      window.removeEventListener("pointercancel", close);
    };
  }, [pressItem]);

  useEffect(
    () => () => {
      if (timer.current != null) window.clearTimeout(timer.current);
    },
    [],
  );

  const pressHandlers = (item: T) => ({
    onContextMenu: (event: ReactPointerEvent<HTMLButtonElement>) =>
      event.preventDefault(),
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (
        !window.matchMedia?.("(hover: none) and (pointer: coarse)")
          ?.matches
      )
        return;
      fired.current = false;
      suppressClickUntil.current = 0;
      start.current = { x: event.clientX, y: event.clientY };
      if (timer.current != null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        fired.current = true;
        setPressItem(item);
      }, 350);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => {
      const from = start.current;
      if (!from) return;
      // Arrastar para rolar o mostrador cancela o pressionar.
      if (
        Math.hypot(event.clientX - from.x, event.clientY - from.y) > 12
      )
        cancelTimer();
    },
    onPointerUp: () => {
      cancelTimer();
      if (fired.current)
        suppressClickUntil.current = Date.now() + 700;
    },
    onPointerCancel: () => {
      cancelTimer();
      if (fired.current)
        suppressClickUntil.current = Date.now() + 700;
    },
  });

  /** true quando o clique é o do soltar depois de pressionar. */
  const consumePressClick = () => {
    if (!fired.current || Date.now() > suppressClickUntil.current)
      return false;
    fired.current = false;
    suppressClickUntil.current = 0;
    return true;
  };

  return { pressItem, setPressItem, pressHandlers, consumePressClick };
}

