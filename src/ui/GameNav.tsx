import { GAME_AREAS, type GameArea } from "./gameAreas";
import styles from "./GameNav.module.css";

/**
 * Navegação fixa do jogo (Humberto, 28/12): o mesmo rail à
 * esquerda em toda tela do dashboard -- Início, Alquimista,
 * Nexian e Inventário, sempre no mesmo lugar. Batalha saiu
 * do rail e mora no menu da direita do início. O centro
 * troca o conteúdo e a direita mostra o contexto.
 * Atalhos 1-4 no desktop (número no canto do item).
 */

export default function GameNav({
  active,
  onSelect,
}: {
  active: GameArea;
  onSelect: (area: GameArea) => void;
}) {
  return (
    <nav className={styles.rail} aria-label="Áreas do jogo">
      {GAME_AREAS.map(({ id, label, icon, shortcut }) => (
        <button
          key={id}
          type="button"
          className={`${styles.item} ${active === id ? styles.itemActive : ""}`}
          onClick={() => onSelect(id)}
          aria-pressed={active === id}
          aria-keyshortcuts={shortcut}
          title={`${label} (atalho ${shortcut})`}
        >
          <span className={styles.icon}>{icon}</span>
          <span className={styles.label}>{label}</span>
          <span className={styles.key} aria-hidden="true">{shortcut}</span>
        </button>
      ))}
    </nav>
  );
}
