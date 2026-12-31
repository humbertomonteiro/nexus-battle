import GameButton from "./GameButton";
import StoryCharacterFigure from "./StoryCharacterFigure";
import styles from "./StoryManualGuide.module.css";

/**
 * Guia pós-missão 2 (Humberto, 31/12): Edran em cena guiando
 * aprimorar até 30%, depois sinergia e relíquias — equipar uma
 * de cada e subir uma comum ao grau III. Um passo por vez; o
 * passo mora no storage e avança pelo estado real do save.
 */
const STORY_FORGE_GUIDE_LINES = [
  "Agora, vamos aprimorar seu equipamento! Escolha um card do seu deck e aprimore até 30%. Material e moedas já estão na sua bolsa — clique em Aprimorar quantas vezes precisar.",
  "Perfeito! Viu a sinergia trabalhando? Equipamento evocado, reação na hora certa e card aprimorado: é assim que a dupla fica forte.",
  "Todo alquimista da Academia das Escamas Eternas tem relíquias. Vou ajudar você a equipar e evoluir suas relíquias. Clique no menu para ir para Relíquias.",
  "Não há nada equipado ainda: você ganhou uma relíquia de cada — Manopla, Martelo e Orbe. Toque em cada círculo e equipe as três. Quem escolhe é você.",
  "Agora evolua uma relíquia comum até o grau III: botão Melhorar grau, duas vezes. Fragmentos e moedas já estão na sua bolsa.",
  "Pronto, Aren. Arsenal aprimorado, relíquias equipadas e evoluídas. Você já está pronto para a próxima fase.",
] as const;

interface Props {
  step: number;
  onContinue: () => void;
  onGoRelics: () => void;
  onGoStory: () => void;
}

export default function StoryForgeGuide({
  step,
  onContinue,
  onGoRelics,
  onGoStory,
}: Props) {
  const line =
    STORY_FORGE_GUIDE_LINES[
      Math.min(step, STORY_FORGE_GUIDE_LINES.length - 1)
    ];
  return (
    <div className={styles.guide} data-story-forge-guide={step}>
      <StoryCharacterFigure
        name="Edran Veyl"
        active
        className={styles.figure}
      />
      <div className={styles.bubble}>
        <p className={styles.text} data-story-forge-line="">
          <strong>Edran Veyl:</strong> {line}
        </p>
        {step === 0 && (
          <p className={styles.hint}>
            Alquimista → Forja → Aprimorar: um card do deck até 30%.
          </p>
        )}
        {step === 3 && (
          <p className={styles.hint}>Toque nos círculos Manopla, Martelo e Orbe.</p>
        )}
        {step === 4 && (
          <p className={styles.hint}>Melhorar grau na relíquia equipada, até o grau III.</p>
        )}
        {step === 1 && (
          <GameButton variant="primary" onClick={onContinue}>
            Continuar
          </GameButton>
        )}
        {step === 2 && (
          <GameButton variant="primary" onClick={onGoRelics}>
            Ir para Relíquias
          </GameButton>
        )}
        {step === 5 && (
          <GameButton variant="primary" onClick={onGoStory}>
            Ir para a história
          </GameButton>
        )}
      </div>
    </div>
  );
}
