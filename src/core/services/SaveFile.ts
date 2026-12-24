/**
 * Export/import save file (Fase 4): protects progress before the
 * economy is worth real money/time. Export wraps the player DTO in
 * a small envelope; import validates the envelope (or a raw player
 * object from an older export) before anything touches the save.
 */

export const SAVE_FILE_GAME = "nexus-battle";
export const SAVE_FILE_VERSION = 1;

export interface SaveFile {
  game: typeof SAVE_FILE_GAME;
  version: number;
  exportedAt: string;
  player: Record<string, unknown>;
}

export function buildSaveFile(
  playerDto: Record<string, unknown>,
  now = new Date()
): SaveFile {
  return {
    game: SAVE_FILE_GAME,
    version: SAVE_FILE_VERSION,
    exportedAt: now.toISOString(),
    player: playerDto,
  };
}

export function saveFileName(playerName: string, now = new Date()): string {
  const safe = playerName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "jogador";
  const date = now.toISOString().slice(0, 10);
  return `nexus-battle-save-${safe}-${date}.json`;
}

export type ImportResult =
  | { ok: true; player: Record<string, unknown> }
  | { ok: false; error: string };

function looksLikePlayer(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const player = value as Record<string, unknown>;
  return (
    typeof player.name === "string" &&
    player.name.trim().length > 0 &&
    Array.isArray(player.nexianSquad) &&
    player.nexianSquad.length > 0 &&
    Array.isArray(player.cardsAcquired)
  );
}

/** Parses and validates an imported save file's text. Never throws. */
export function parseSaveFile(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "Arquivo inválido: não é um JSON de save." };
  }
  if (parsed && typeof parsed === "object" && "game" in parsed) {
    const file = parsed as Partial<SaveFile>;
    if (file.game !== SAVE_FILE_GAME) {
      return { ok: false, error: "Arquivo de outro jogo: save não importado." };
    }
    if (typeof file.version !== "number" || file.version > SAVE_FILE_VERSION) {
      return {
        ok: false,
        error: "Save de uma versão mais nova do jogo: atualize o jogo antes.",
      };
    }
    if (!looksLikePlayer(file.player)) {
      return { ok: false, error: "Save incompleto: jogador não encontrado." };
    }
    return { ok: true, player: file.player };
  }
  // Raw player object (older/manual export) is still accepted.
  if (looksLikePlayer(parsed)) return { ok: true, player: parsed };
  return { ok: false, error: "Arquivo inválido: save não reconhecido." };
}
