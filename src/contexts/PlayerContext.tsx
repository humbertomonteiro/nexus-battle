import { createContext, useContext, useState, useEffect } from "react";
import { Player, type PlayerProps } from "../core/entities/Player";
import { Nexian } from "../core/entities/Nexian";
import { migrateSavedPlayer } from "../core/services/SaveMigration";

type PlayerContextType = {
  player: Player | null;
  setPlayer: React.Dispatch<React.SetStateAction<Player | null>>;
  getPlayer: () => Player | null;
  createPlayer: (player: PlayerProps) => void;
};

export const PlayerContext = createContext<PlayerContextType | undefined>(
  undefined
);

type PlayerProviderProps = { children: React.ReactNode };

export const PlayerProvider = ({ children }: PlayerProviderProps) => {
  const [player, setPlayer] = useState<Player | null>(null);

  useEffect(() => {
    const storedPlayer = localStorage.getItem("player-nexus");
    if (storedPlayer) {
      try {
        const parsedPlayer = JSON.parse(storedPlayer);

        const migrated = migrateSavedPlayer(parsedPlayer);
        const validatedPlayer: PlayerProps = {
          ...(migrated as unknown as PlayerProps),
          nexianSquad: migrated.nexianSquad.map((n) => new Nexian(n)),
        };

        const newPlayer = new Player(validatedPlayer);
        setPlayer(newPlayer);
      } catch (error) {
        console.error("Erro ao carregar jogador do localStorage:", error);
        localStorage.removeItem("player-nexus");
        setPlayer(null);
      }
    }
  }, []);

  const getPlayer = (): Player | null => {
    const playerLocalStorage = localStorage.getItem("player-nexus");
    if (!playerLocalStorage) {
      return null;
    }
    try {
      const parsedPlayer = JSON.parse(playerLocalStorage);

      const migrated = migrateSavedPlayer(parsedPlayer);
      const validatedPlayer: PlayerProps = {
        ...(migrated as unknown as PlayerProps),
        nexianSquad: migrated.nexianSquad.map((n) => new Nexian(n)),
      };

      return new Player(validatedPlayer);
    } catch (error) {
      console.error("Erro ao parsear jogador do localStorage:", error);
      localStorage.removeItem("player-nexus");
      return null;
    }
  };

  const createPlayer = (playerProps: PlayerProps) => {
    try {
      // **CORREÇÃO: Salvar apenas os DTOs, não as instâncias completas**
      const serializedPlayer = {
        ...playerProps,
        // Converter Nexian[] para NexianProps[] (DTO)
        nexianSquad: playerProps.nexianSquad.map((nexian) =>
          nexian instanceof Nexian ? nexian.toDTO() : nexian
        ),
        // Já deve ser NexianProps[]
        nexiansAcquired: playerProps.nexiansAcquired,
      };

      const newPlayer = new Player(playerProps);
      localStorage.setItem("player-nexus", JSON.stringify(serializedPlayer));
      setPlayer(newPlayer);
    } catch (error) {
      console.error("Erro ao criar jogador:", error);
    }
  };

  return (
    <PlayerContext.Provider
      value={{ player, setPlayer, getPlayer, createPlayer }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error("usePlayer must be used within a PlayerProvider");
  }
  return context;
};
