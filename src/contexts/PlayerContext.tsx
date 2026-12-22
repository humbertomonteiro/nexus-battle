import { createContext, useContext, useState, useEffect } from "react";
import { Player, type PlayerProps } from "../core/entities/Player";
import { Nexian } from "../core/entities/Nexian";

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

        // **CORREÇÃO: Usar os dados diretamente, sem tentar extrair .props**
        const validatedPlayer: PlayerProps = {
          ...parsedPlayer,
          // Garantir que nexianSquad seja um array de Nexian
          nexianSquad: parsedPlayer.nexianSquad.map((nexianData: any) => {
            // Se já for uma instância de Nexian (com props), criar nova instância limpa
            if (nexianData.props) {
              return new Nexian(nexianData.props);
            }
            // Se for dados simples, usar diretamente
            return new Nexian(nexianData);
          }),
          nexiansAcquired: parsedPlayer.nexiansAcquired || [],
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

      // **CORREÇÃO: Mesma lógica do useEffect**
      const validatedPlayer: PlayerProps = {
        ...parsedPlayer,
        nexianSquad: parsedPlayer.nexianSquad.map((nexianData: any) => {
          if (nexianData.props) {
            return new Nexian(nexianData.props);
          }
          return new Nexian(nexianData);
        }),
        nexiansAcquired: parsedPlayer.nexiansAcquired || [],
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
