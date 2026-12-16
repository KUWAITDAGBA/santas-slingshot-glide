import React, { useEffect, useRef } from "react";
import { createGame } from "../game/Game";

const GameComponent: React.FC = () => {
  const gameContainerRef = useRef<HTMLDivElement>(null);
  const gameInstanceRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (gameContainerRef.current && !gameInstanceRef.current) {
      gameInstanceRef.current = createGame(gameContainerRef.current.id);
    }

    return () => {
      if (gameInstanceRef.current) {
        gameInstanceRef.current.destroy(true);
        gameInstanceRef.current = null;
      }
    };
  }, []);

  return (
    <div
      id="phaser-game"
      ref={gameContainerRef}
      style={{
        width: "min(100vw, calc(100vh * 9 / 16))",
        height: "min(100vh, calc(100vw * 16 / 9))",
        maxWidth: "100vw",
        maxHeight: "100vh",
        overflow: "hidden",
        boxShadow: "0 0 48px rgba(56, 189, 248, 0.22)",
        borderRadius: "12px",
      }}
    />
  );
};

export default GameComponent;
