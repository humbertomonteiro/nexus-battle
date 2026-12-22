import { Routes, Route } from "react-router-dom";
import Home from "../pages/Home";
import TrainingBattle from "../pages/TrainingBattle";

export default function ReoutesApp() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/training-battle" element={<TrainingBattle />} />
    </Routes>
  );
}
