import { useCallback, useEffect, useRef, useState } from "react";
import { getBoard, saveBoard } from "@/lib/api";
import type { BoardData } from "@/lib/kanban";

export const useBoard = (onSessionExpired: () => void) => {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [error, setError] = useState<"load" | "save" | null>(null);
  const unsaved = useRef<BoardData | null>(null);
  const saving = useRef<Promise<void> | null>(null);

  const load = useCallback(
    () =>
      getBoard().then(
        (saved) => {
          if (saved) {
            setBoard(saved);
          } else {
            onSessionExpired();
          }
        },
        () => {
          setBoard(null);
          setError("load");
        }
      ),
    [onSessionExpired]
  );

  useEffect(() => {
    load();
  }, [load]);

  // Saves one board at a time, so saves reach the server in order. Changes made
  // during a save are covered by the next one, as each saves the whole board.
  const saveAll = async () => {
    try {
      while (unsaved.current) {
        const next = unsaved.current;
        unsaved.current = null;
        if (!(await saveBoard(next))) {
          onSessionExpired();
          return;
        }
      }
    } catch {
      setError("save");
      await load();
      unsaved.current = null;
    }
  };

  const updateBoard = (next: BoardData) => {
    setBoard(next);
    setError(null);
    unsaved.current = next;
    saving.current ??= saveAll().finally(() => {
      saving.current = null;
    });
  };

  const waitForSaves = async () => {
    await saving.current;
  };

  // Shows a board that is already saved.
  const showSavedBoard = (saved: BoardData) => {
    setBoard(saved);
    setError(null);
  };

  return { board, error, updateBoard, waitForSaves, showSavedBoard };
};
