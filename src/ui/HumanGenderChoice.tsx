import type { HumanGender } from "../core/entities/Human";
import HumanFigure from "./HumanFigure";
import styles from "./HumanGenderChoice.module.css";

interface Props {
  value?: HumanGender;
  onChoose: (gender: HumanGender) => void;
}

const OPTIONS: { gender: HumanGender; label: string }[] = [
  { gender: "male", label: "Masculino" },
  { gender: "female", label: "Feminino" },
];

/** Alchemist appearance choice: creation, and once for old saves. */
export default function HumanGenderChoice({ value, onChoose }: Props) {
  return (
    <div className={styles.options} role="radiogroup" aria-label="Aparência do alquimista">
      {OPTIONS.map(({ gender, label }) => (
        <button
          key={gender}
          type="button"
          role="radio"
          aria-checked={value === gender}
          className={`${styles.option} ${value === gender ? styles.optionActive : ""}`}
          onClick={() => onChoose(gender)}
        >
          <HumanFigure gender={gender} className={styles.figure} />
          <span className={styles.label}>{label}</span>
        </button>
      ))}
    </div>
  );
}
