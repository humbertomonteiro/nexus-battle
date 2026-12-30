import type { ButtonHTMLAttributes, ReactNode } from "react";
import { playBattleSound, unlockAudio } from "./battleSounds";
import styles from "./GameButton.module.css";

/**
 * Componente de botões reutilizável (Humberto, 25/12): tipos
 * padronizados para reusar o CSS em todo lugar, em vez de cada
 * tela inventar o seu.
 *  - primary: dourado velho escuro, ação principal (Usar, confirmar)
 *  - gold: mesmo dourado velho (Salvar)
 *  - danger: vermelho escuro (desmontar, apagar)
 *  - ghost: placa escura discreta (cancelar, secundário)
 *  - icon: quadradinho só de ícone (+, −, desmontar)
 */
export type GameButtonVariant = "primary" | "gold" | "danger" | "ghost" | "icon";

export default function GameButton({
  variant = "ghost",
  small = false,
  className = "",
  children,
  onClick,
  ...rest
}: {
  variant?: GameButtonVariant;
  small?: boolean;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      onClick={(event) => {
        // Clique de metal tangendo (Fase 11); falha nunca bloqueia.
        unlockAudio();
        playBattleSound("metalClick");
        onClick?.(event);
      }}
      className={`${styles.button} ${styles[variant]} ${small ? styles.small : ""} ${className}`}
    >
      {children}
    </button>
  );
}
