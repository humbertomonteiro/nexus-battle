import GameButton from "./GameButton";
import StoryCharacterFigure from "./StoryCharacterFigure";
import styles from "./StoryManualGuide.module.css";

/**
 * Guia pós-missão 3 (Humberto, 31/12): Tharok ensina a treinar
 * uma habilidade até o grau II e trocar uma habilidade, com os
 * materiais ganhos na missão. Diálogo no topo, sem cobrir os
 * botões Treinar/Trocar das placas.
 */
const LINES = [
  "Escolha qualquer habilidade e treine até o grau II. A Essência Elemental da missão paga o treino.",
  "Também não precisa ficar preso às mesmas habilidades. Você pode trocar sua configuração sempre que quiser. Agora troque uma habilidade por outra — o Cristal de Fogo da missão paga a troca. Atenção: a raridade da habilidade nova é sorteada e ela sempre começa no grau I.",
  "Muito bem! Agora Ignis está um passo mais próximo de dominar seu verdadeiro potencial.",
] as const;

export default function StorySkillGuide({
  step,
  onGoStory,
  onClose,
}: {
  step: number;
  onGoStory: () => void;
  /** Fechar o guia (balão não fica flutuando sem saída). */
  onClose?: () => void;
}) {
  const line = LINES[Math.min(step, LINES.length - 1)];
  return (
    <div
      className={`${styles.guide} ${styles.guideTop}`}
      data-story-skill-guide={step}
    >
      <StoryCharacterFigure name="Tharok" active className={styles.figure} />
      <div className={styles.bubble}>
        {onClose && step < 2 && (
          <button type="button" className={styles.guideClose} aria-label="Fechar guia" onClick={onClose}>✕</button>
        )}
        <p className={styles.text} data-story-skill-line="">
          <strong>Tharok:</strong> {line}
        </p>
        {step === 0 && (
          <p className={styles.hint}>Botão Treinar em destaque, até o grau II.</p>
        )}
        {step === 1 && (
          <p className={styles.hint}>Botão Trocar em destaque.</p>
        )}
        {step >= 2 && (
          <GameButton variant="primary" onClick={onGoStory}>
            Ir para a história
          </GameButton>
        )}
      </div>
    </div>
  );
}
