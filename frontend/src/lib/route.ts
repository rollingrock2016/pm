import { useSyncExternalStore } from "react";

// The website is one static page, so the part of the address after the # says what
// to show. This keeps the user's place after a refresh, and the back button works.
export type Route =
  | { page: "boards" }
  | { page: "board"; boardId: number }
  | { page: "users" }
  | { page: "account" };

export const parseRoute = (hash: string): Route => {
  const board = /^#\/boards\/(\d+)$/.exec(hash);
  if (board) {
    return { page: "board", boardId: Number(board[1]) };
  }
  if (hash === "#/users" || hash === "#/account") {
    return { page: hash === "#/users" ? "users" : "account" };
  }
  return { page: "boards" };
};

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

export const useRoute = () =>
  parseRoute(
    useSyncExternalStore(
      subscribe,
      () => window.location.hash,
      () => ""
    )
  );
