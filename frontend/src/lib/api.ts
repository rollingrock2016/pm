import type { BoardData } from "@/lib/kanban";

export type User = { username: string };

export type ChatMessage = { role: "user" | "assistant"; content: string };

// An error whose message is safe to show to the user, such as one from the server.
export class ApiError extends Error {}

// Identifies the saved board that this page last loaded or saved. Sent with each
// save, so that the server can refuse one that would undo a change made elsewhere.
let boardTag: string | null = null;

// Resolves to null on a 401. Throws an ApiError if the server returns any other
// error, or a TypeError if it cannot be reached.
const request = async (path: string, init?: RequestInit) => {
  const response = await fetch(`/api${path}`, init);
  if (response.status === 401) {
    return null;
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ApiError(
      typeof body?.detail === "string" ? body.detail : "Something went wrong."
    );
  }
  boardTag = response.headers.get("ETag") ?? boardTag;
  return response;
};

export const getMe = async (): Promise<User | null> =>
  (await request("/me"))?.json() ?? null;

export const login = async (
  username: string,
  password: string
): Promise<User | null> =>
  (
    await request("/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    })
  )?.json() ?? null;

export const logout = async () => {
  await request("/logout", { method: "POST" });
};

export const getBoard = async (): Promise<BoardData | null> =>
  (await request("/board"))?.json() ?? null;

// Resolves to whether the user is still logged in.
export const saveBoard = async (board: BoardData): Promise<boolean> =>
  (await request("/board", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(boardTag && { "If-Match": boardTag }),
    },
    body: JSON.stringify(board),
  })) !== null;

// The board is null if it did not change.
export const sendChat = async (
  message: string,
  history: ChatMessage[]
): Promise<{ reply: string; board: BoardData | null } | null> =>
  (
    await request("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history }),
    })
  )?.json() ?? null;
