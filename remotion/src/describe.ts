// Turns recorded API calls into the short lines shown in the overlays.
import type { RequestEvent } from "./trace";

type Card = { id: string; title: string; details: string };
type Board = {
  columns: { id: string; title: string; cardIds: string[] }[];
  cards: Record<string, Card>;
};

export type Line = { text: string; tone?: "add" | "remove" | "change" | "muted" };

export const HANDLERS: Record<string, { client: string; server: string[] }> = {
  "GET /api/me": {
    client: "api.ts > getMe()",
    server: ["auth.py > current_user()", "auth.py > me()"],
  },
  "POST /api/login": { client: "api.ts > login()", server: ["auth.py > login()"] },
  "POST /api/logout": { client: "api.ts > logout()", server: ["auth.py > logout()"] },
  "GET /api/board": {
    client: "useBoard.ts > getBoard()",
    server: ["auth.py > current_user()", "board.py > get_board()", "db.py > read_board()"],
  },
  "PUT /api/board": {
    client: "useBoard.ts > saveBoard()",
    server: [
      "auth.py > current_user()",
      "board.py > Board (Pydantic checks)",
      "board.py > put_board()",
      "db.py > write_board()",
    ],
  },
  "POST /api/chat": {
    client: "KanbanBoard.tsx > sendChat()",
    server: [
      "chat.py > chat()",
      "ai.py > complete()  ->  OpenRouter",
      "chat.py > apply() each operation",
      "db.py > write_board()",
    ],
  },
};

const isBoard = (value: unknown): value is Board =>
  typeof value === "object" && value !== null && "columns" in value && "cards" in value;

const short = (text: string, max = 34) =>
  text.length > max ? `${text.slice(0, max - 1)}...` : text;

const shortId = (id: string) => (id.length > 12 ? `${id.slice(0, 11)}...` : id);

const titleOf = (board: Board, id: string) => short(board.cards[id]?.title ?? id, 26);

export const diffBoards = (before: Board, after: Board): Line[] => {
  const lines: Line[] = [];
  for (const id of Object.keys(after.cards)) {
    const old = before.cards[id];
    const card = after.cards[id];
    if (!old) {
      lines.push({ text: `+ cards["${shortId(id)}"]: "${short(card.title, 24)}"`, tone: "add" });
      continue;
    }
    if (old.title !== card.title) {
      lines.push({ text: `~ cards["${id}"].title: "${short(card.title, 24)}"`, tone: "change" });
    }
    if (old.details !== card.details) {
      lines.push({ text: `~ cards["${id}"].details changed`, tone: "change" });
    }
  }
  for (const id of Object.keys(before.cards)) {
    if (!after.cards[id]) {
      lines.push({ text: `- cards["${id}"]: "${titleOf(before, id)}"`, tone: "remove" });
    }
  }
  for (const column of after.columns) {
    const old = before.columns.find((c) => c.id === column.id);
    if (!old) continue;
    if (old.title !== column.title) {
      lines.push({ text: `~ ${column.id}.title: "${column.title}"`, tone: "change" });
    }
    const added = column.cardIds.filter((id) => !old.cardIds.includes(id));
    const removed = old.cardIds.filter((id) => !column.cardIds.includes(id));
    for (const id of added) {
      lines.push({ text: `+ ${column.id}.cardIds: ${shortId(id)}`, tone: "add" });
    }
    for (const id of removed) {
      lines.push({ text: `- ${column.id}.cardIds: ${shortId(id)}`, tone: "remove" });
    }
  }
  return lines;
};

const summary = (board: Board): Line => ({
  text: `{ columns: [${board.columns.length}], cards: {${Object.keys(board.cards).length}} }`,
  tone: "muted",
});

// The board the client last knew of, before `index`.
export const boardBefore = (events: RequestEvent[], index: number): Board | null => {
  for (let i = index - 1; i >= 0; i--) {
    const { method, requestBody, responseBody } = events[i];
    if (method === "PUT" && isBoard(requestBody)) return requestBody;
    if (isBoard(responseBody)) return responseBody;
    if (
      typeof responseBody === "object" &&
      responseBody !== null &&
      "board" in responseBody &&
      isBoard(responseBody.board)
    ) {
      return responseBody.board;
    }
  }
  return null;
};

export const describeRequest = (event: RequestEvent, before: Board | null) => {
  const sent: Line[] = [];
  const received: Line[] = [];
  const req = event.requestBody;
  const res = event.responseBody;

  if (isBoard(req)) {
    sent.push({ text: "The whole board, as JSON. Changes:", tone: "muted" });
    sent.push(...(before ? diffBoards(before, req) : [summary(req)]));
  } else if (typeof req === "object" && req !== null && "message" in req) {
    const chat = req as { message: string; history: unknown[] };
    sent.push({ text: `message: "${short(chat.message, 60)}"` });
    sent.push({
      text: `history: [${chat.history.length} earlier message${chat.history.length === 1 ? "" : "s"}]`,
      tone: chat.history.length ? "change" : "muted",
    });
  } else if (req) {
    for (const [key, value] of Object.entries(req as object)) {
      sent.push({ text: `${key}: ${JSON.stringify(value)}` });
    }
  }

  if (res === null) {
    received.push({ text: "No body", tone: "muted" });
  } else if (isBoard(res)) {
    received.push(summary(res));
  } else if (typeof res === "object" && "reply" in res) {
    const chat = res as { reply: string; board: Board | null };
    received.push({ text: `reply: "${short(chat.reply, 70)}"` });
    if (chat.board === null) {
      received.push({ text: "board: null  (no operations)", tone: "change" });
    } else {
      received.push({ text: "board: the new board. Changes:", tone: "muted" });
      received.push(...(before ? diffBoards(before, chat.board) : [summary(chat.board)]));
    }
  } else {
    for (const [key, value] of Object.entries(res as object)) {
      received.push({ text: `${key}: ${JSON.stringify(value)}` });
    }
  }
  if (event.setCookie) {
    received.push({ text: `Set-Cookie: ${short(event.setCookie, 44)}`, tone: "change" });
  }
  return { sent, received };
};
