import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlayer } from "../../contexts/PlayerContext";
import CreatePlayer from "../CreatePlayer";
import Dashboard from "../Dashboard";
import styles from "./Home.module.css";

type ContentType = "create-player" | "game";

export default function Home() {
  const { player, createPlayer } = usePlayer();
  const [content, setContent] = useState<ContentType>("create-player");

  useEffect(() => {
    setContent(player ? "game" : "create-player");
  }, [player]);

  return (
    <motion.main
      className={styles.main}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <AnimatePresence mode="wait">
        {content === "game" ? (
          <motion.div
            key="game"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -100 }}
            transition={{ duration: 0.3 }}
          >
            <Dashboard />
          </motion.div>
        ) : (
          <motion.div
            key="create-player"
            initial={{ opacity: 0, x: -100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 100 }}
            transition={{ duration: 0.3 }}
          >
            <CreatePlayer onCreatePlayer={createPlayer} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.main>
  );
}
