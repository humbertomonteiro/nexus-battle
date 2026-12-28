import styles from "./GradeBadge.module.css";

/**
 * Selo de grau compartilhado (Humberto, 28/12): sempre que o
 * grau aparece numa placa, card de relíquia ou círculo, ele
 * mora num círculo meio dentro / meio fora do canto superior
 * direito. O número romano cresce em dourado conforme o grau;
 * o nome completo fica no aria-label/title.
 */

const ROMAN = ["", "I", "II", "III", "IV"] as const;

export default function GradeBadge({
  grade,
  size = "md",
  shape = "rect",
  inline = false,
}: {
  grade: number;
  size?: "sm" | "md" | "lg";
  /** rect: canto da placa/box; circle: borda do círculo. */
  shape?: "rect" | "circle";
  /** Dentro do fluxo (comparação de treino), sem sobrepor. */
  inline?: boolean;
}) {
  const roman = ROMAN[grade] ?? String(grade);
  return (
    <span
      className={`${styles.badge} ${styles[`size-${size}`]} ${
        styles[`grade-${Math.min(Math.max(grade, 1), 4)}`]
      } ${inline ? styles.inline : styles[`shape-${shape}`]}`}
      data-grade-badge={grade}
      role="img"
      aria-label={`Grau ${roman}`}
      title={`Grau ${roman}`}
    >
      {roman}
    </span>
  );
}
