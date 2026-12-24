import { PlayerProvider } from "./contexts/PlayerContext";
import { BrowserRouter } from "react-router-dom";
import ReoutesApp from "./Routes/RoutesApp";
import MusicController from "./ui/MusicController";

function App() {
  return (
    <BrowserRouter>
      <PlayerProvider>
        <ReoutesApp />
        <MusicController />
      </PlayerProvider>
    </BrowserRouter>
  );
}

export default App;
