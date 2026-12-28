import type { Player, PlayerProps } from "../core/entities/Player";
import GameButton from "./GameButton";
import { SparkIcon } from "./icons";
import styles from "./DevLevelControl.module.css";

/**
 * Controle DEV de nível (Humberto, 28/12): presets nos gates da
 * evolução (15/35/60) e no teto real do jogo (80), para testar
 * evolução e oponente sem farmar. Vive no overlay DEV — nível,
 * EXP e stats reais ficam intactos; desligar a chave volta.
 */
const DEV_LEVEL_PRESETS = [1, 15, 35, 60, 80] as const;

export default function DevLevelControl({
  player,
  createPlayer,
}: {
  player: Player;
  createPlayer: (props: PlayerProps) => void;
}) {
  if (!player.devAllCards) return null;
  const nexian = player.activeNexian;

  const choose = (level: number) => {
    if (player.setDevLevel(level)) createPlayer(player.toProps());
  };

  return (
    <div className={styles.box} aria-label="DEV nível de teste">
      <span className={styles.label}>
        <SparkIcon size={15} />
        DEV nível {nexian.level}
        <small>real {nexian.realLevel}</small>
      </span>
      <span className={styles.presets}>
        {DEV_LEVEL_PRESETS.map((level) => (
          <GameButton
            key={level}
            small
            variant={nexian.level === level ? "primary" : "ghost"}
            aria-pressed={nexian.level === level}
            aria-label={`DEV nível ${level}${level === 80 ? " máximo" : ""}`}
            onClick={() => choose(level)}
          >
            {level === 80 ? "80 máx" : level}
          </GameButton>
        ))}
      </span>
    </div>
  );
}
