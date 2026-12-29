import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import styles from "./HelpTip.module.css";

/**
 * Padrão de ajuda (Humberto, 25/12): explicação longa não fica na
 * tela — só subtítulo breve. O "?" abre um balão com a explicação
 * completa; fecha clicando fora, no Escape ou no ✕.
 * Reutilizável em qualquer tela: <HelpTip label="...">texto</HelpTip>
 */
export default function HelpTip({
  label,
  children,
  align = "left",
  trigger,
  buttonClassName,
}: {
  /** Nome acessível do botão, ex.: "Como funciona a forja". */
  label: string;
  children: ReactNode;
  /** Balão alinhado à direita quando o ? fica num menu lateral direito. */
  align?: "left" | "right" | "center";
  /** Gatilho no lugar do "?": ex. ícone de categoria da habilidade. */
  trigger?: ReactNode;
  /** Classe extra para o botão quando o gatilho é um ícone. */
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const balloonId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <span className={styles.wrap} ref={wrapRef}>
      <button
        type="button"
        className={`${styles.button} ${buttonClassName ?? ""}`}
        aria-label={label}
        aria-expanded={open}
        aria-controls={balloonId}
        onClick={() => setOpen((value) => !value)}
      >
        {trigger ?? "?"}
      </button>
      {open && (
        <span className={`${styles.balloon} ${align === "right" ? styles.balloonRight : align === "center" ? styles.balloonCenter : ""}`} id={balloonId} role="note">
          <button
            type="button"
            className={styles.close}
            aria-label="Fechar explicação"
            onClick={() => setOpen(false)}
          >
            ✕
          </button>
          {children}
        </span>
      )}
    </span>
  );
}
