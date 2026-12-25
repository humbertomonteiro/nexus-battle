import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./GameButton.module.css";

/**
 * Componente de botões reutilizável (Humberto, 25/12): tipos
 * padronizados para reusar o CSS em todo lugar, em vez de cada
 * tela inventar o seu.
 *  - primary: placa vermelha de ação principal (Usar, confirmar)
 *  - gold: placa dourada (Salvar)
 *  - ghost: placa escura discreta (cancelar, secundário)
 *  - icon: quadradinho só de ícone (+, −, desmontar)
 */
export type GameButtonVariant = "primary" | "gold" | "ghost" | "icon";

export default function GameButton({
  variant = "ghost",
  small = false,
  className = "",
  children,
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
      className={`${styles.button} ${styles[variant]} ${small ? styles.small : ""} ${className}`}
    >
      {children}
    </button>
  );
}
