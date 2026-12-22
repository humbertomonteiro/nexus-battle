import { PlayerProvider } from "./contexts/PlayerContext";
import { BrowserRouter } from "react-router-dom";
import ReoutesApp from "./Routes/RoutesApp";

function App() {
  return (
    <BrowserRouter>
      <PlayerProvider>
        <ReoutesApp />
      </PlayerProvider>
    </BrowserRouter>
  );
}

export default App;
