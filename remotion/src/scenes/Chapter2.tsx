// Chapter 2: the architecture.
import type React from "react";
import { Code, Tags } from "../components/Blocks";
import { Flow } from "../components/Flow";
import { SceneFrame } from "../components/Frame";
import { C } from "../theme";

const KICKER = "2 - Architecture";

export const System: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="The whole system"
  >
    <Flow
      width={1080}
      height={640}
      groups={[{ label: 'Docker container "pm"', x: 360, y: 40, w: 720, h: 260, at: 2 }]}
      nodes={[
        { id: "browser", label: "Browser", sub: "the website", x: 0, y: 105, w: 260, h: 130, at: 0.5 },
        { id: "api", label: "FastAPI", sub: "127.0.0.1:8000", x: 400, y: 105, w: 280, h: 130, color: C.purpleLight, at: 1 },
        { id: "db", label: "SQLite", sub: "volume pm-data", x: 780, y: 105, w: 260, h: 130, color: C.yellow, at: 1.5 },
        { id: "ai", label: "OpenRouter", sub: "the AI", x: 400, y: 440, w: 280, h: 130, color: C.green, at: 2.5 },
      ]}
      steps={[
        { from: "browser", to: "api", at: 2, label: "One origin serves the website and the API, on this computer only" },
        { from: "api", to: "db", at: 8.3, label: "Boards are read from and saved to one SQLite file, on a volume" },
        { from: "api", to: "ai", at: 12.8, label: "Only the server calls the AI, so the key stays on the server" },
        { from: "api", to: "browser", at: 16.1, back: true, label: "JSON goes back to the browser" },
      ]}
    />
  </SceneFrame>
);

export const DockerBuild: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="How the container is built"
  >
    <Flow
      width={1080}
      height={640}
      nodes={[
        { id: "node", label: "Stage 1", sub: "node:26-slim", x: 0, y: 0, w: 420, h: 110, at: 0.5 },
        { id: "build", label: "npm ci, npm run build", x: 0, y: 190, w: 420, h: 110, at: 0.8 },
        { id: "out", label: "frontend/out", sub: "static files", x: 0, y: 380, w: 420, h: 110, at: 1.1 },
        { id: "py", label: "Stage 2", sub: "uv:python3.14-trixie-slim", x: 620, y: 0, w: 460, h: 110, color: C.purpleLight, at: 1.4 },
        { id: "sync", label: "uv sync --locked --no-dev", x: 620, y: 190, w: 460, h: 110, color: C.purpleLight, at: 1.7 },
        { id: "image", label: "Final image", sub: "backend/app + frontend/out", x: 620, y: 380, w: 460, h: 110, color: C.yellow, at: 2 },
        { id: "run", label: "docker run --env-file .env", sub: "scripts/start.ps1, start.sh", x: 620, y: 540, w: 460, h: 100, color: C.green, at: 2.3 },
      ]}
      steps={[
        { from: "node", to: "build", at: 2.3, label: "Node installs the website's libraries and builds it" },
        { from: "build", to: "out", at: 3.4, label: "The result is plain HTML, JS and CSS" },
        { from: "py", to: "sync", at: 4.5, label: "uv installs the server's locked libraries, without dev tools" },
        { from: "out", to: "image", at: 6, label: "Only the built files cross over. Node is left behind" },
        { from: "image", to: "run", at: 12.2, label: "The key is passed in at start time, never stored in the image" },
      ]}
    />
  </SceneFrame>
);

export const SaveLifecycle: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="Following one save"
  >
    <Flow
      width={1080}
      height={640}
      groups={[
        { label: "Browser", x: -20, y: 20, w: 1120, h: 200, at: 0.3 },
        { label: "FastAPI server", x: -20, y: 360, w: 1120, h: 200, at: 0.6 },
      ]}
      nodes={[
        { id: "board", label: "KanbanBoard.tsx", sub: "card dropped", x: 0, y: 60, w: 320, h: 120, at: 0.5 },
        { id: "use", label: "useBoard.ts", sub: "one save at a time", x: 380, y: 60, w: 320, h: 120, at: 0.7 },
        { id: "api", label: "api.ts", sub: "saveBoard()", x: 760, y: 60, w: 320, h: 120, at: 0.9 },
        { id: "auth", label: "current_user()", sub: "auth.py", x: 760, y: 400, w: 320, h: 120, color: C.purpleLight, at: 1.1 },
        { id: "check", label: "Board model", sub: "board.py (Pydantic)", x: 380, y: 400, w: 320, h: 120, color: C.purpleLight, at: 1.3 },
        { id: "db", label: "write_board()", sub: "db.py -> SQLite", x: 0, y: 400, w: 320, h: 120, color: C.yellow, at: 1.5 },
      ]}
      steps={[
        { from: "board", to: "use", at: 2, label: "The screen changes at once, then a save is queued" },
        { from: "use", to: "api", at: 5.7, label: "Saves go one at a time, so they arrive in order" },
        { from: "api", to: "auth", at: 9.9, label: "PUT /api/board: the whole board, plus the session cookie" },
        { from: "auth", to: "check", at: 12.5, label: "No valid session: 401. Otherwise the rules are checked" },
        { from: "check", to: "db", at: 14.7, label: "Bad board: 422. Good board: UPDATE boards SET data = ?" },
        { from: "db", to: "api", at: 20, back: true, label: "204 No Content: it worked" },
        { from: "api", to: "board", at: 23.7, tone: "error", label: "If a save fails: show an error, reload the saved board" },
      ]}
    />
  </SceneFrame>
);

export const Sessions: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="Login and sessions"
  >
    <Flow
      width={1080}
      height={640}
      nodes={[
        { id: "browser", label: "Browser", x: 0, y: 230, w: 260, h: 130, at: 0.4 },
        { id: "login", label: "login()", sub: "auth.py", x: 420, y: 40, w: 280, h: 120, color: C.purpleLight, at: 0.7 },
        { id: "sessions", label: "sessions", sub: "dict, in memory", x: 800, y: 40, w: 280, h: 120, color: C.yellow, at: 1 },
        { id: "dep", label: "current_user()", sub: "Depends(...)", x: 420, y: 430, w: 280, h: 120, color: C.purpleLight, at: 1.3 },
        { id: "route", label: "Protected route", sub: "board, chat, me", x: 800, y: 430, w: 280, h: 120, at: 1.6 },
      ]}
      steps={[
        { from: "browser", to: "login", at: 1, label: "POST /api/login with the username and password" },
        { from: "login", to: "sessions", at: 2.8, label: "secrets.token_urlsafe() is stored: token -> username" },
        { from: "login", to: "browser", at: 5.9, back: true, label: "Set-Cookie: session=...; HttpOnly. Scripts can't read it" },
        { from: "browser", to: "dep", at: 10.5, label: "Every later request carries the cookie" },
        { from: "dep", to: "sessions", at: 13.2, label: "Unknown token: 401, and the route never runs" },
        { from: "dep", to: "route", at: 15.2, label: "Known token: the route runs, with the username" },
      ]}
    />
  </SceneFrame>
);

export const DataModel: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="The data model"
  >
    <div style={{ display: "flex", gap: 40 }}>
      <div style={{ width: 800 }}>
        <Code
          file="backend/app/db.py"
          fontSize={24}
          highlight={[8, 9]}
          highlightAt={2.5}
          code={`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS boards (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
    data TEXT NOT NULL
);`}
        />
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 28 }}>
        <Code
          file="boards.data (shortened)"
          at={2.5}
          fontSize={24}
          highlightAt={1e6}
          code={`{
  "columns": [
    { "id": "col-backlog", "title": "Backlog",
      "cardIds": ["card-1", "card-2"] }, ...
  ],
  "cards": {
    "card-1": { "id": "card-1",
      "title": "Align roadmap themes", "details": "..." }
  }
}`}
        />
        <Tags
          at={11.3}
          stagger={0.8}
          fontSize={26}
          items={[
            { text: "Same 5 column ids, same order", color: C.yellow },
            { text: "Every card in exactly one column", color: C.yellow },
            { text: "Checked by Pydantic, not SQLite", color: C.purpleLight },
          ]}
        />
      </div>
    </div>
  </SceneFrame>
);

export const AiPath: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="How the AI changes the board"
  >
    <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
      <Flow
        width={1080}
        height={500}
        nodes={[
          { id: "browser", label: "Browser", sub: "board locked", x: 0, y: 30, w: 290, h: 120, at: 0.4 },
          { id: "chat", label: "chat()", sub: "chat.py", x: 395, y: 30, w: 290, h: 120, color: C.purpleLight, at: 0.7 },
          { id: "ai", label: "OpenRouter", sub: "muse-ember-1.1", x: 790, y: 30, w: 290, h: 120, color: C.green, at: 1 },
          { id: "reply", label: "AIReply", sub: "Pydantic check", x: 790, y: 330, w: 290, h: 120, color: C.purpleLight, at: 1.3 },
          { id: "apply", label: "apply()", sub: "all or none", x: 395, y: 330, w: 290, h: 120, color: C.purpleLight, at: 1.6 },
          { id: "db", label: "SQLite", sub: "write_board()", x: 0, y: 330, w: 290, h: 120, color: C.yellow, at: 1.9 },
        ]}
        steps={[
          { from: "browser", to: "chat", at: 1.5, label: "POST /api/chat: { message, history }" },
          { from: "chat", to: "ai", at: 7.7, label: "Prompt + board JSON + history. Strict JSON schema, Meta's hosting only" },
          { from: "ai", to: "reply", at: 12, back: true, label: "The reply must match: { reply, operations[] }" },
          { at: 18.6, tone: "muted", label: "Only create_card, edit_card and move_card exist" },
          { from: "reply", to: "apply", at: 27.8, label: "Board loaded again. One bad operation: nothing saved, 502" },
          { from: "apply", to: "db", at: 29.5, label: "Saved once every operation has worked" },
          { from: "chat", to: "browser", at: 32.5, back: true, label: "{ reply, board } returned, and the board unlocks" },
        ]}
      />
      <Tags
        at={18.6}
        stagger={0.6}
        fontSize={28}
        items={[
          { text: "create_card", color: C.green },
          { text: "edit_card", color: C.green },
          { text: "move_card", color: C.green },
          { text: "delete_card", color: C.red, strike: true },
          { text: "rename_column", color: C.red, strike: true },
        ]}
      />
    </div>
  </SceneFrame>
);
