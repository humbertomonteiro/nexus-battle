import styles from "./ManaOrb.module.css";

/**
 * Esfera de mana igual à do card (Humberto, 25/12): gema azul
 * facetada com o número dentro, no lugar de "1 MANA" escrito.
 * Corrompida paga HP: esfera vermelha com a porcentagem.
 */
export default function ManaOrb({
  manaCost,
  hpCostPercent,
}: {
  manaCost: number;
  hpCostPercent?: number;
}) {
  const corrupted = hpCostPercent !== undefined;
  return (
    <span
      className={`${styles.orb} ${corrupted ? styles.hp : ""}`}
      title={corrupted ? "Custo em HP do parceiro" : "Custo de mana"}
      aria-label={corrupted ? `${hpCostPercent}% de HP` : `${manaCost} de mana`}
      role="img"
    >
      {corrupted ? `${hpCostPercent}%` : manaCost}
    </span>
  );
}
