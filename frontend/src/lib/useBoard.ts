import { useCallback, useEffect, useRef, useState } from "react";
import { getBoard, saveBoard } from "@/lib/api";
import type { BoardData } from "@/lib/kanban";

export const useBoard = (onSessionExpired: () => void) => {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [error, setError] = useState<"load" | "save" | null>(null);
  const [isReloading, setIsReloading] = useState(false);
  const unsaved = useRef<BoardData | null>(null);
  const saving = useRef<Promise<boolean> | null>(null);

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
  // Resolves to whether everything was saved.
  const saveAll = async () => {
    try {
      while (unsaved.current) {
        const next = unsaved.current;
        unsaved.current = null;
        if (!(await saveBoard(next))) {
          onSessionExpired();
          return false;
        }
      }
      return true;
    } catch {
      setError("save");
      setIsReloading(true);
      await load();
      unsaved.current = null;
      setIsReloading(false);
      return false;
    }
  };

  const updateBoard = (next: BoardData) => {
    // The reload would undo this change, and the error must stay on screen. The
    // board is locked, but a drag that has already started can still finish.
    if (isReloading) {
      return;
    }
    setBoard(next);
    setError(null);
    unsaved.current = next;
    saving.current ??= saveAll().finally(() => {
      saving.current = null;
    });
  };

  // Resolves to false if a save under way fails.
  const waitForSaves = async () => (await saving.current) ?? true;

  // Shows a board that is already saved.
  const showSavedBoard = (saved: BoardData) => {
    setBoard(saved);
    setError(null);
  };

  return { board, error, isReloading, updateBoard, waitForSaves, showSavedBoard };
};
