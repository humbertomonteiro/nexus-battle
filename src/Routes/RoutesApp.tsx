import { Routes, Route } from "react-router-dom";
import Home from "../pages/Home";
import TrainingBattle from "../pages/TrainingBattle";
import StoryMode from "../pages/StoryMode";
import UserPage from "../pages/UserPage";

export default function ReoutesApp() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/training-battle" element={<TrainingBattle />} />
      <Route path="/historia" element={<StoryMode />} />
      <Route path="/usuario" element={<UserPage />} />
    </Routes>
  );
}
