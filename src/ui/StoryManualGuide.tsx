import GameButton from "./GameButton";
import StoryCharacterFigure from "./StoryCharacterFigure";
import styles from "./StoryManualGuide.module.css";

/**
 * Guia do manual depois da missão 1 (Humberto, 31/12): Edran
 * em cena, uma fala por vez. Passos de clique (ícone do
 * manual, Manual no inventário, seção de equipamentos) não
 * têm Continuar — o destaque na tela é o botão.
 */
const STORY_MANUAL_LINES = [
  "Perfeito! Seu arsenal está pronto. Mas ainda há muito a aprender sobre seus equipamentos.",
  "Antes de continuar, tenho mais um presente para você. Um manual de batalha!",
  "Este é seu inventário. Aqui você encontrará seus itens, equipamentos e cards.",
  "E neste manual encontrará informações importantes sobre batalhas, equipamentos e suas propriedades.",
  "Cada peça de equipamento possui características próprias. Temos elmos, peitorais, manoplas e perneiras. Cada categoria oferece atributos diferentes e pode desencadear reações únicas durante o combate.",
  "Consulte o manual sempre que precisar. Ele também estará disponível durante as batalhas.",
] as const;

/** Passos com botão Continuar (os outros avançam no clique guiado). */
const CONTINUE_STEPS = new Set([0, 2, 4]);

interface Props {
  step: number;
  onContinue: () => void;
}

export default function StoryManualGuide({ step, onContinue }: Props) {
  const line = STORY_MANUAL_LINES[Math.min(step, STORY_MANUAL_LINES.length - 1)];
  return (
    <div className={styles.guide} data-story-manual-guide={step}>
      <StoryCharacterFigure
        name="Edran Veyl"
        active
        className={styles.figure}
      />
      <div className={styles.bubble}>
        <p className={styles.text} data-story-manual-line="">
          <strong>Edran Veyl:</strong> {line}
        </p>
        {step === 1 && (
          <p className={styles.hint}>Toque no ícone do manual, no topo.</p>
        )}
        {step === 3 && (
          <p className={styles.hint}>Toque em Manual, no menu do inventário.</p>
        )}
        {step === 5 && (
          <p className={styles.hint}>
            Abra a seção Cards de equipamento do manual.
          </p>
        )}
        {CONTINUE_STEPS.has(step) && (
          <GameButton variant="primary" onClick={onContinue}>
            Continuar
          </GameButton>
        )}
      </div>
    </div>
  );
}
