import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, getBoard, saveBoard, type SavedBoard } from "@/lib/api";
import type { BoardData, Change } from "@/lib/kanban";

// How often to look for changes made by other people.
export const REFRESH_MS = 10_000;

// How many saves in a row can find that someone else has just saved.
const MAX_CONFLICTS = 5;

const applyAll = (changes: Change[], board: BoardData) =>
  changes.reduce((current, change) => change(current), board);

const hasStatus = (error: unknown, status: number) =>
  error instanceof ApiError && error.status === status;

// While paused, changes made by other people are not shown.
export const useBoard = (boardId: number, isPaused: boolean) => {
  const [board, setBoard] = useState<BoardData | null>(null);
  const [error, setError] = useState<"load" | "save" | null>(null);
  const [isReloading, setIsReloading] = useState(false);
  // The board on screen is the last one known to be on the server, plus the
  // user's changes that are not saved yet.
  const saved = useRef<SavedBoard | null>(null);
  const unsaved = useRef<Change[]>([]);
  const saving = useRef<Promise<boolean> | null>(null);

  const show = useCallback((next: SavedBoard) => {
    saved.current = next;
    setBoard(applyAll(unsaved.current, next.board));
  }, []);

  const showLoadError = useCallback(() => {
    setBoard(null);
    setError("load");
  }, []);

  const load = useCallback(
    () => getBoard(boardId).then(show, showLoadError),
    [boardId, show, showLoadError]
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (isPaused) {
      return;
    }
    const refresh = async () => {
      const before = saved.current;
      if (!before || saving.current || document.hidden) {
        return;
      }
      try {
        const next = await getBoard(boardId);
        // If a save has started or finished meanwhile, this board may be older.
        const isLatest = saved.current === before && !saving.current;
        if (isLatest && next.tag !== before.tag) {
          show(next);
        }
      } catch (failure) {
        // Deleted, or no longer shared. Otherwise, the next refresh may work.
        if (hasStatus(failure, 404)) {
          showLoadError();
        }
      }
    };
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, [boardId, isPaused, show, showLoadError]);

  // Saves one board at a time, so saves reach the server in order. Changes made
  // during a save are covered by the next one. If someone else has saved, makes
  // the changes again on top of theirs. Resolves to whether everything was saved.
  const saveAll = async () => {
    let conflicts = 0;
    try {
      while (unsaved.current.length > 0) {
        const { board: base, tag } = saved.current!;
        const count = unsaved.current.length;
        const next = applyAll(unsaved.current, base);
        try {
          const nextTag = await saveBoard(boardId, { board: next, tag });
          unsaved.current = unsaved.current.slice(count);
          saved.current = { board: next, tag: nextTag };
          conflicts = 0;
        } catch (failure) {
          if (!hasStatus(failure, 409) || ++conflicts > MAX_CONFLICTS) {
            throw failure;
          }
          show(await getBoard(boardId));
        }
      }
      return true;
    } catch {
      unsaved.current = [];
      setError("save");
      setIsReloading(true);
      await load();
      setIsReloading(false);
      return false;
    }
  };

  const updateBoard = (change: Change) => {
    // The error must stay on screen. The board is locked during a reload, but a
    // drag that has already started can still finish.
    if (isReloading || !board) {
      return;
    }
    unsaved.current = [...unsaved.current, change];
    setBoard((current) => current && change(current));
    setError(null);
    saving.current ??= saveAll().finally(() => {
      saving.current = null;
    });
  };

  // Resolves to false if a save under way fails.
  const waitForSaves = async () => (await saving.current) ?? true;

  // Shows a board that is already saved.
  const showSavedBoard = (next: SavedBoard) => {
    show(next);
    setError(null);
  };

  return { board, error, isReloading, updateBoard, waitForSaves, showSavedBoard };
};
