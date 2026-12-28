import { getToday, type BoardData, type Card } from "@/lib/kanban";

export type User = { username: string; isAdmin: boolean };
export type UserSummary = User & { boardCount: number };

export type Role = "owner" | "editor" | "viewer";
export type Member = { username: string; role: Role };

export type BoardSummary = {
  id: number;
  name: string;
  role: Role;
  owner: string;
  updatedAt: string;
  cardCount: number;
  doneCount: number;
  // Of cards that are not done.
  dueDates: string[];
};
export type BoardDetails = {
  id: number;
  name: string;
  role: Role;
  members: Member[];
};

// A board as it is on the server. The tag identifies this version of it, and is
// sent with each save, so that the server can refuse one that would undo a change
// made by someone else.
export type SavedBoard = { board: BoardData; tag: string };

export type Task = {
  boardId: number;
  boardName: string;
  columnTitle: string;
  card: Card;
};

// The username is null if the account has been deleted.
export type Comment = {
  id: number;
  username: string | null;
  body: string;
  createdAt: string;
};
export type Activity = {
  id: number;
  username: string | null;
  byAi: boolean;
  text: string;
  createdAt: string;
};

export type ChatMessage = { role: "user" | "assistant"; content: string };

// An error whose message is safe to show to the user, such as one from the server.
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
  }
}

export const errorMessage = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : "Could not reach the server. Please try again.";

let handleSessionExpired = () => {};

// Called whenever a request fails because the user is no longer logged in.
export const onSessionExpired = (handler: () => void) => {
  handleSessionExpired = handler;
};

// Throws an ApiError if the server returns an error, or a TypeError if it cannot
// be reached.
const request = async (
  method: string,
  path: string,
  body?: unknown,
  headers?: Record<string, string>
) => {
  const response = await fetch(`/api${path}`, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
  });
  if (response.ok) {
    return response;
  }
  if (response.status === 401 && path !== "/me" && path !== "/login") {
    handleSessionExpired();
  }
  const reply = await response.json().catch(() => null);
  throw new ApiError(
    typeof reply?.detail === "string" ? reply.detail : "Something went wrong.",
    response.status
  );
};

const get = async <T>(path: string): Promise<T> =>
  (await request("GET", path)).json();

// Accounts

// Resolves to null if nobody is logged in.
export const getMe = async (): Promise<User | null> => {
  try {
    return await get<User>("/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
};

export const login = async (username: string, password: string): Promise<User> =>
  (await request("POST", "/login", { username, password })).json();

export const register = async (
  username: string,
  password: string
): Promise<User> =>
  (await request("POST", "/register", { username, password })).json();

export const logout = () => request("POST", "/logout");

export const changePassword = (current: string, next: string) =>
  request("PUT", "/me/password", { current, new: next });

// User management, for admins

export const getUsers = () => get<UserSummary[]>("/users");

export const createUser = (username: string, password: string, isAdmin: boolean) =>
  request("POST", "/users", { username, password, isAdmin });

export const updateUser = (
  username: string,
  update: { isAdmin?: boolean; password?: string }
) => request("PATCH", `/users/${username}`, update);

export const deleteUser = (username: string) =>
  request("DELETE", `/users/${username}`);

// Boards

export const getBoards = () => get<BoardSummary[]>("/boards");

export const getTasks = () => get<Task[]>("/tasks");

export const createBoard = async (name: string): Promise<BoardDetails> =>
  (await request("POST", "/boards", { name })).json();

export const getBoardDetails = (id: number) => get<BoardDetails>(`/boards/${id}`);

export const renameBoard = (id: number, name: string) =>
  request("PATCH", `/boards/${id}`, { name });

export const deleteBoard = (id: number) => request("DELETE", `/boards/${id}`);

export const setMember = (id: number, username: string, role: Role) =>
  request("PUT", `/boards/${id}/members/${encodeURIComponent(username)}`, { role });

export const removeMember = (id: number, username: string) =>
  request("DELETE", `/boards/${id}/members/${username}`);

export const getActivity = (id: number) => get<Activity[]>(`/boards/${id}/activity`);

export const getComments = (id: number, cardId: string) =>
  get<Comment[]>(`/boards/${id}/cards/${cardId}/comments`);

export const addComment = (id: number, cardId: string, body: string) =>
  request("POST", `/boards/${id}/cards/${cardId}/comments`, { body });

export const deleteComment = (id: number, commentId: number) =>
  request("DELETE", `/boards/${id}/comments/${commentId}`);

export const getBoard = async (id: number): Promise<SavedBoard> => {
  const response = await request("GET", `/boards/${id}/content`);
  return { board: await response.json(), tag: response.headers.get("ETag")! };
};

// Resolves to the tag of the board that is now saved.
export const saveBoard = async (
  id: number,
  { board, tag }: SavedBoard
): Promise<string> => {
  const response = await request("PUT", `/boards/${id}/content`, board, {
    "If-Match": tag,
  });
  return response.headers.get("ETag")!;
};

// The most messages the server accepts.
const MAX_HISTORY = 20;

// The board is null if it did not change.
export const sendChat = async (
  id: number,
  message: string,
  history: ChatMessage[]
): Promise<{ reply: string; saved: SavedBoard | null }> => {
  const response = await request("POST", `/boards/${id}/chat`, {
    message,
    history: history.slice(-MAX_HISTORY),
    today: getToday(),
  });
  const { reply, board } = await response.json();
  return {
    reply,
    saved: board && { board, tag: response.headers.get("ETag")! },
  };
};
