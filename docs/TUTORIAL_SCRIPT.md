# Tutorial video script: Kanban Studio under the hood

A scene-by-scene storyboard for an educational video that explains how this app works. The audience is developers who know some web basics but have not seen this codebase. Every fact here was checked against the code on `main`. Where the docs and code differ, the code wins.

## Production settings

| Setting | Value |
| --- | --- |
| Format | 1920x1080, 30 fps, Remotion |
| Running time | 8:41 (15,636 frames). Illustrated scenes last as long as their voiceover. Live scenes last as long as their clip or their voiceover, whichever is longer, holding the clip's last frame |
| Theme | Dark developer theme. Background `#0b1220`, panels `#111a2e`, borders `#1e2a44`. Accents from the project's colors: yellow `#ecad0a` for highlights, blue `#209dd7` for requests and links, purple `#753991` for actions and the AI, gray `#888888` for labels. Headings are white on dark. Navy `#032147` is used for diagram boxes, as it is too dark for text here |
| Fonts | Inter for text, JetBrains Mono for code, routes and JSON |
| Narration | Spoken by Microsoft's `en-US-AndrewNeural` voice, and shown as captions. The text is in `remotion/src/narration.json`. Animations are timed to the moment their phrase is spoken |
| App under test | Kanban Studio from this repository, logged in as `user` / `password` |

## Chapter overview

| # | Chapter | Type |
| --- | --- | --- |
| 0 | Cold open | Illustrated |
| 1 | System and tech stack | Illustrated |
| 2 | End-to-end architecture | Illustrated |
| 3 | Feature walkthroughs | Live capture with overlays |
| 4 | Codebase and guardrails recap | Illustrated |

Each chapter opens with a spoken chapter card. Scene durations below are the storyboard's estimates; the voice sets the real ones.

## Shared visual components

These are built once in Remotion and used throughout.

| Component | What it shows |
| --- | --- |
| `ChapterCard` | Chapter number, title and a one-line goal, with a yellow rule drawn left to right |
| `TechCard` | Logo-free card: name, version, language tag, and a "why it's here" line. No third-party logos, to avoid trademark issues |
| `FlowDiagram` | Boxes (Browser, FastAPI, SQLite, OpenRouter) joined by arrows. A blue dot travels along an arrow to show a request, and a yellow dot shows the response |
| `ApiBadge` | Overlay pinned to the top-right of live clips: method pill (GET blue, POST purple, PUT yellow), route, status code, time in ms |
| `PayloadPanel` | Slides in under the `ApiBadge`. Shortened JSON of the request and response, with the key fields highlighted |
| `HandlerChip` | Under the payload: the code that handles the call, such as `board.py > put_board()`, and the frontend caller, such as `api.ts > saveBoard()` |
| `CodeSnippet` | A few real lines from the repository, with one line highlighted |
| `Caption` | Narration text, bottom center, two lines at most |

---

## Chapter 0: Cold open (0:00 to 0:20)

### Scene 0.1: Title (20 s, illustrated)

**Visual.** Black, then a still of the logged-in board fades up, blurred. "Kanban Studio, under the hood" types on in white. Below it, four chips appear one at a time: Next.js, FastAPI, SQLite, OpenRouter.

**Narration.**
> This is Kanban Studio: a project board you can sign in to, drag cards around on, and change by chatting with an AI. In the next eleven minutes we'll follow every click from the browser, through a Python API, into a database, out to an AI model, and back again.

---

## Chapter 1: System and tech stack (0:20 to 2:35)

### Scene 1.1: Chapter card (5 s, illustrated)

`ChapterCard`: "1. The tech stack. What it is built with, and why."

### Scene 1.2: What the app must do (20 s, illustrated)

**Visual.** Five requirement lines from `AGENTS.md` check in one at a time: sign in; see a Kanban board; rename the fixed columns; drag and edit cards; an AI chat that can create, edit and move cards. Then three limit tags slide in: "One hardcoded login", "One board per user", "Runs locally in Docker".

**Narration.**
> The requirements are short. Sign in, see one board, rename its columns, drag and edit cards, and let an AI change cards from a chat. It's an MVP, so the login is hardcoded and it runs locally in one Docker container. Every technology choice follows from that.

### Scene 1.3: Languages (25 s, illustrated)

**Visual.** A 3x2 grid of `TechCard`s, appearing in pairs:

| Card | Callout |
| --- | --- |
| TypeScript 6.0 | The website. Types catch mistakes before the code runs |
| TSX and CSS | What the page shows, and how it looks |
| Python 3.14 | The server |
| SQL | Reading and writing the database |
| Bash and PowerShell | Start and stop scripts for Mac, Linux and Windows |
| JSON | The common language: boards, API messages, AI replies |

JSON is then highlighted yellow, with thin lines connecting it to the other five.

**Narration.**
> Six languages, each with one job. TypeScript for the website, Python for the server, SQL for the database, and shell scripts to start and stop it all. The thread that ties them together is JSON: the board, every API message and every AI reply is JSON.

### Scene 1.4: Frontend stack (25 s, illustrated)

**Visual.** A browser window outline. Inside, cards stack up: Next.js 16.5 (static export), React 19.3, Tailwind CSS 4.3, dnd-kit (core 6.3, sortable 10.0), clsx 2.1. Then a `CodeSnippet` of `frontend/next.config.ts` with `output: "export"` highlighted, and an arrow to a folder labeled `frontend/out/`, plain HTML, JS and CSS.

**Narration.**
> The website is React, built with Next.js. But Next.js is used only as a build tool: static export turns the whole site into plain files in an out folder. There's no Node server in production. Tailwind handles styling, and dnd-kit handles drag and drop.

### Scene 1.5: Backend stack (25 s, illustrated)

**Visual.** A server outline. Cards: FastAPI 0.166, Uvicorn 0.56, Pydantic 2.14, httpx2 2.18, and uv as the package manager. A `CodeSnippet` of `backend/app/main.py`, highlighting the three `include_router` lines, then the final `app.mount("/", StaticFiles(...))`.

**Narration.**
> The server is FastAPI, a Python web framework, run by Uvicorn. Pydantic checks the shape of every piece of data coming in, including the AI's replies. And note the last line of main.py: the same server also serves the static website, so one process on one port does everything.

### Scene 1.6: Data and AI (20 s, illustrated)

**Visual.** Left: a single file icon `pm.db` with "SQLite, built into Python" and two small tables. Right: an OpenRouter box fanning out to several model boxes, one highlighted: `meta/muse-ember-1.1:free`. A small `.env` tag shows `OPENROUTER_MODEL` and `OPENROUTER_PROVIDER=meta`, with the key value hidden.

**Narration.**
> Data lives in SQLite: a whole database in one file, with no separate server. For the AI, OpenRouter gives one API to many models. The model name comes from an environment variable, so it can be swapped without touching code. AGENTS.md originally named a different model; the free Meta model was chosen after testing, as you'll see.

### Scene 1.7: Developer tools (20 s, illustrated)

**Visual.** A toolbelt row: Docker, uv, Node 26 and npm, Vitest 5.1, Playwright 1.65, pytest 9.2, ESLint 9.39, Git, Claude Code. Then a callout: "Node is only needed to build. The running app is Python only."

**Narration.**
> Around the app sits the tooling. Docker packages it, uv installs Python, npm builds the website. Three test tools cover three layers: Vitest for components, pytest for the server, and Playwright for the whole app in a real browser. The app itself was built with Claude Code, working from a written plan.

---

## Chapter 2: End-to-end architecture (2:35 to 5:10)

### Scene 2.1: Chapter card (5 s, illustrated)

`ChapterCard`: "2. Architecture. How a request travels."

### Scene 2.2: The whole system (25 s, illustrated)

**Visual.** `FlowDiagram` built up box by box:

```
Browser  <-->  FastAPI (port 8000)  <-->  SQLite (volume pm-data)
                     |
                     +------>  OpenRouter (AI)
```

A dashed container outline draws around FastAPI and SQLite, labeled "Docker container `pm`". A small lock on the port reads "127.0.0.1 only".

**Narration.**
> Here's the whole system. One container runs FastAPI on port 8000, open only to this computer since the login is hardcoded. The database file sits on a Docker volume, so it survives restarts. And the server, never the browser, talks to OpenRouter, so the API key never leaves the server.

### Scene 2.3: How the container is built (20 s, illustrated)

**Visual.** Two lanes from the `Dockerfile`. Stage 1, `node:26-slim`: `npm ci`, `npm run build`, producing `frontend/out`. Stage 2, `uv:python3.14`: `uv sync --locked --no-dev`, copy `backend/app`, then `frontend/out` crosses from lane 1 into lane 2. Lane 1 then fades out, labeled "discarded". Finally, `scripts/start.ps1` shows `docker run ... -p 127.0.0.1:8000:8000 -v pm-data:/app/data --env-file .env`, with `--env-file` highlighted.

**Narration.**
> The Dockerfile has two stages. Node builds the website, then a slim Python image takes only the built files and the server code. Node doesn't ship. The secret key isn't baked in either: the start script passes the .env file in when the container starts.

### Scene 2.4: Lifecycle of one save (35 s, illustrated)

**Visual.** The main teaching diagram. Five lanes, left to right: React component, `useBoard.ts`, `api.ts`, FastAPI route, SQLite. A card is dropped into a new column, and a blue packet travels:

1. `KanbanBoard` updates the screen at once (optimistic update)
2. `useBoard.ts` queues the save, one at a time
3. `api.ts > saveBoard()` sends `PUT /api/board` with the whole board as JSON, and the `session` cookie
4. `auth.py > current_user()` looks up the cookie, or returns 401
5. `board.py > Board` (Pydantic) checks the rules: five fixed column ids, every card in exactly one column. Bad board: 422
6. `db.py > write_board()` runs `UPDATE boards SET data = ?`
7. A yellow packet returns: `204 No Content`

A side branch shows the failure path: save fails, an error banner appears, the board reloads from the server.

**Narration.**
> Let's follow one save. You drop a card, and the screen updates straight away. Behind it, useBoard queues a save, so saves arrive in order. api.ts sends the whole board with PUT. FastAPI first checks the session cookie, then Pydantic checks the board's rules, and only then is it written to SQLite. The reply is a 204: it worked, nothing to return. If anything fails, the website reloads the saved board, so the screen always matches the database.

### Scene 2.5: Login and sessions (20 s, illustrated)

**Visual.** `POST /api/login` with `{"username":"user","password":"password"}`. On the server, `secrets.token_urlsafe()` makes a token, stored in a `sessions` dict in memory. A cookie travels back: `session=<token>; HttpOnly; SameSite=Lax`. Then a `CodeSnippet` from `auth.py` showing `CurrentUser = Annotated[str, Depends(current_user)]`, and three route signatures that use it lighting up.

**Narration.**
> Logging in creates a random token, kept in a dictionary in the server's memory, and sent back as an HTTP-only cookie that page scripts can't read. Every protected route declares a CurrentUser dependency, so FastAPI checks the cookie before the route runs. The API enforces login, not the website.

### Scene 2.6: Data model (25 s, illustrated)

**Visual.** Two table cards: `users (id, username UNIQUE)` and `boards (id, user_id UNIQUE -> users.id, data TEXT)`. The `data` cell expands into the board JSON: `columns[]` with `id`, `title`, `cardIds[]`, and a `cards{}` map. Three rule tags pin to it: "Same 5 column ids, same order", "Every card in exactly one column", "Card key matches its id". A final tag: "SQLite doesn't enforce these. Pydantic does."

**Narration.**
> The database has just two tables. Each user has one board, and the whole board is stored as one JSON value, because the website and the AI both work with whole boards. SQLite doesn't know the board's rules, so the backend enforces them, in one Pydantic validator.

### Scene 2.7: The AI request path (45 s, illustrated)

**Visual.** `FlowDiagram` with OpenRouter added. Steps animate in sequence:

1. Browser: `POST /api/chat` with `{ message, history }`. The board panel greys out, labeled `inert`
2. `chat.py > chat()`: loads the board, builds the messages: system prompt + board JSON, then history, then the new message
3. `ai.py > complete()`: `POST https://openrouter.ai/api/v1/chat/completions`, with `response_format: json_schema (strict)` and `provider.only: ["meta"]`
4. The reply arrives as JSON and is parsed by `AIReply`: `reply` plus `operations[]`
5. Three operation chips appear: `create_card`, `edit_card`, `move_card`. Two ghost chips, `delete_card` and `rename_column`, appear crossed out: "Not in the schema"
6. The board is loaded again, and the operations are applied. If any fails, none are saved (502)
7. `db.write_board()`, then `{ reply, board }` goes back to the browser, which unlocks

**Narration.**
> Now the AI. When you send a message, the website locks the board and posts the message with the conversation so far. The server adds the current board to a system prompt and calls OpenRouter, asking for Structured Outputs: a reply that must match a strict JSON schema. The AI doesn't return a new board. It returns a list of operations, and there are only three kinds: create, edit and move. Delete isn't in the schema, so the AI can't delete, by design. The server reloads the board, applies all the operations or none of them, saves, and sends back the reply and the new board.

---

## Chapter 3: Feature walkthroughs (5:10 to 9:55)

Every scene in this chapter is a live screen capture with synced overlays. When a request appears in `network-trace.json`, the `ApiBadge`, `PayloadPanel` and `HandlerChip` slide in for 4 seconds, or until the next request.

### Capture rules (apply to every clip)

- Viewport and video 1920x1080, Chromium, device scale factor 1.
- A visible cursor: a 28 px circle with a white ring, injected with `page.addInitScript`. It follows `mousemove` and pulses purple on `mousedown`.
- The mouse moves to each target with `page.mouse.move(x, y, { steps: 25 })`, rather than jumping.
- A 1.5 s pause before and after every click, key press and drop.
- Typing uses `locator.pressSequentially(text, { delay: 60 })` so viewers see it typed.
- Each clip starts from the demo board, reset with an API call before recording starts, so it is not in the video.
- Each clip is its own browser context, so it is its own video file: `remotion/public/clips/<id>.webm`.
- The network log records only `/api/*` calls, with the time since the clip started. No request headers are kept. The `Set-Cookie` value is saved as `session=<redacted>; HttpOnly; SameSite=Lax`.

### Selectors used

All of these are already used by the existing Playwright tests in `frontend/tests/`.

| Target | Selector |
| --- | --- |
| Username, password | `getByLabel("Username")`, `getByLabel("Password")` |
| Sign in | `getByRole("button", { name: "Sign in" })` |
| Column | `getByTestId("column-col-backlog")` (and `col-discovery`, `col-progress`, `col-review`, `col-done`) |
| Card | `getByTestId("card-card-1")` |
| Column title | `column.getByLabel("Column title")` |
| Add a card | `column.getByRole("button", { name: "Add a card" })` |
| Card form fields | `getByPlaceholder("Card title")`, `getByPlaceholder("Details")` |
| Submit new card | `getByRole("button", { name: "Add card", exact: true })` |
| Edit, delete card | `getByRole("button", { name: "Edit <title>", exact: true })`, `"Delete <title>"` |
| Save edit | `getByRole("button", { name: "Save", exact: true })` |
| Open chat | `getByRole("button", { name: "Ask AI" })` |
| Chat input | `getByLabel("Message")` |
| Waiting text | `getByText("Thinking...")` |
| Board (locked check) | `getByTestId("board")` with attribute `inert` |
| Log out | `getByRole("button", { name: "Log out", exact: true })` |

### Scene 3.1: Chapter card (5 s, illustrated)

`ChapterCard`: "3. In the app. Every click, and the call behind it."

### Scene 3.2: Signing in (40 s, live) - clip `01-sign-in`

**Setup (not recorded).** New context with no cookies.

**Playwright actions.**

1. `page.goto("/")` and wait for `getByLabel("Username")`
2. Click Username, type `user`
3. Click Password, type `wrong`
4. Click Sign in. Wait for `getByText("Incorrect username or password.")`
5. Click Password, select all, type `password`
6. Click Sign in. Wait for `getByTestId("column-col-backlog")`
7. Hold 2 s on the board

**Overlays.**

| Trigger | Method and route | Status | Payload shown | Handler |
| --- | --- | --- | --- | --- |
| Page load | `GET /api/me` | 401 | (none) | `auth.py > current_user()` raises 401. `api.ts` turns 401 into `null`, so `App` shows the login form |
| First Sign in | `POST /api/login` | 401 | `{"username":"user","password":"wrong"}` | `auth.py > login()` |
| Second Sign in | `POST /api/login` | 200 | Request `{"username":"user","password":"password"}`. Response `{"username":"user"}`, plus `Set-Cookie: session=<redacted>; HttpOnly` | `auth.py > login()` |
| Board appears | `GET /api/board` | 200 | `{ columns: [5], cards: {8} }` | `board.py > get_board()` then `db.read_board()` |

**Narration.**
> On load, the website asks who's logged in. A 401 means nobody, so we get the login form. A wrong password is also a 401. The right one returns 200 and sets the session cookie, and the website immediately loads the board. Notice that the password is shown here: it's the MVP's hardcoded demo login, and there's no password column in the database.

### Scene 3.3: Adding a card (30 s, live) - clip `02-add-card`

**Setup.** Log in through the API, reset the board, open `/`.

**Playwright actions.**

1. In Backlog, click "Add a card"
2. Type `Write launch checklist` in Card title
3. Type `Owners, dates and a go/no-go call.` in Details
4. Click "Add card". Wait for the `PUT /api/board` response
5. Hold 2 s

**Overlay.** `PUT /api/board` 204. Payload: the Backlog column with the new card id appended to `cardIds`, and the new card in `cards`, both highlighted. Handler: `api.ts > saveBoard()` then `board.py > put_board()`, `Board` validator, `db.write_board()`.

**Narration.**
> Adding a card changes the screen straight away. Then the whole board, new card included, goes to the server with a PUT. Validated, saved, 204. There's no separate "create card" endpoint: one route covers every kind of change.

### Scene 3.4: Editing a card (25 s, live) - clip `03-edit-card`

**Playwright actions.**

1. Click "Edit Align roadmap themes"
2. Select all in Card title, type `Align Q3 roadmap themes`
3. Click "Save". Wait for the PUT
4. Hold 2 s

**Overlay.** `PUT /api/board` 204. Payload: `cards["card-1"].title` highlighted. Handler as in 3.3. Extra callout: "While editing, the card cannot be dragged, so you can select text."

**Narration.**
> Editing works the same way: change the card, send the board. One small detail: a card being edited can't be dragged, because the whole card is the drag handle, and selecting text would otherwise pick it up.

### Scene 3.5: Dragging between columns (25 s, live) - clip `04-drag-card`

**Playwright actions.**

1. Move to the centre of `card-card-2` (Gather customer signals). Pause 1.5 s
2. `mouse.down()`, then move to Discovery, 120 px below its top, in 40 steps
3. `mouse.up()`. Wait for the PUT
4. Hold 2 s

**Overlay.** `PUT /api/board` 204. Payload: two columns shown side by side, `col-backlog.cardIds` losing `card-2` and `col-discovery.cardIds` gaining it. Handler: `kanban.ts > moveCard()` on the client, then the same save path. Callout: "dnd-kit handles the drag. The server only sees the result."

**Narration.**
> Drag and drop is handled entirely in the browser by dnd-kit. When the card lands, a small function, moveCard, rewrites two cardIds lists, and that's all the server sees: a board where the card is in a different list.

### Scene 3.6: Renaming a column (20 s, live) - clip `05-rename-column`

**Playwright actions.**

1. Click Backlog's "Column title"
2. Select all, type `Ideas`. No request yet
3. Press Enter. Wait for the PUT
4. Hold 2 s

**Overlay.** While typing: a gray chip "No request per keystroke". On Enter: `PUT /api/board` 204, with `columns[0].title: "Ideas"` highlighted and `columns[0].id: "col-backlog"` shown unchanged. Callout: "Titles can change. Ids cannot."

**Narration.**
> Renaming a column only saves when you press Enter or leave the field, so there's one request, not one per keystroke. The title changes, but the column id stays col-backlog. The backend rejects any board whose five column ids are different.

### Scene 3.7: Deleting a card (20 s, live) - clip `06-delete-card`

**Playwright actions.**

1. Hover over the "Ship marketing page" card, pause
2. Click "Delete Ship marketing page". Wait for the PUT
3. Hold 2 s

**Overlay.** `PUT /api/board` 204. Payload: `card-7` struck through in both `col-done.cardIds` and `cards`. Callout: "Only the user can delete. Remember this for the AI."

**Narration.**
> Deleting is a user-only action. The card is removed from its column and from the cards map, and the board is saved. Keep that in mind, because the AI can't do this.

### Scene 3.8: Changing the board by chat (55 s, live) - clip `07-ai-chat`, up to its `guardrail` marker

**Playwright actions.**

1. Click "Ask AI". The sidebar opens
2. Click Message, type `Add a card called Book venue to Backlog, and move Gather customer signals to Discovery.`
3. Press Enter
4. Wait for `getByText("Thinking...")`, and check that `getByTestId("board")` has `inert`
5. Wait for the response from `POST /api/chat` (up to 120 s). The pause is trimmed in Remotion if it runs long
6. Check that "Book venue" is in Backlog, and `card-card-2` is in Discovery. If not, fail and re-run
7. Hold 3 s

**Overlays.**

| Moment | Shows |
| --- | --- |
| Enter pressed | `POST /api/chat`. Request `{"message":"Add a card ...","history":[]}`. Handler `api.ts > sendChat()` then `chat.py > chat()` |
| While "Thinking..." | A small inset `FlowDiagram`, reused from Scene 2.7: server to OpenRouter and back. Labeled "Server-side call. Not visible in the browser's network log" |
| Response | `200`, with `reply` and the operations the server applied (`create_card` in col-backlog, `move_card` card-2 to col-discovery), and `board: {...}` |
| Board updates | The two changed cards flash yellow |

The OpenRouter request and response are not in the browser's network trace, as the server makes that call. The inset shows the request shape from `ai.py` and `chat.py`, built from the code, not from the trace.

**Narration.**
> Now the AI. While it thinks, the board is locked, so nothing you do can be overwritten by its changes. On the server, the board and the conversation go to the model, and it answers with a reply and two operations: create a card, and move one. The server applies both, saves, and returns the new board. The website swaps it in, with no refresh.

### Scene 3.9: The AI's limits (25 s, live) - clip `07-ai-chat`, from its `guardrail` marker

**Playwright actions.** Continues in the same context as 3.8, so the history is visible. One context records one video, so 3.8 and 3.9 are one clip, split at the `guardrail` marker.

1. Type `Please delete the Close onboarding sprint card.` and press Enter
2. Wait for the `POST /api/chat` response
3. Check that `card-card-8` is still visible
4. Hold 3 s

**Overlay.** `POST /api/chat` 200. Request: `history` now has two entries, highlighted. Response: `{"reply": "...", "board": null}`, with `board: null` highlighted: "No operations. Board unchanged." Side panel: the `Operation = CreateCard | EditCard | MoveCard` line from `chat.py`.

**Narration.**
> Ask it to delete, and it declines. That's not just politeness from the prompt: there is no delete operation in the schema, so even a confused model couldn't delete a card. Notice the history field: the browser holds the conversation and sends all of it every time, so a refresh clears the chat.

### Scene 3.10: It's all saved (35 s, live) - clip `08-persist-logout`

**Playwright actions.** A new context, logged in, without resetting the board, so the AI's changes from 3.8 are still there.

1. `page.reload()`. Wait for the board
2. Hold 2 s on the cards changed by the AI
3. Click "Log out". Wait for the login form
4. `page.reload()`. Login form still shows
5. Hold 2 s

**Overlays.** On reload: `GET /api/me` 200, then `GET /api/board` 200, with the AI's cards highlighted. On log out: `POST /api/logout` 204, `Set-Cookie: session=""` (expired). Handler `auth.py > logout()` removes the token from `sessions`. On reload: `GET /api/me` 401.

**Narration.**
> Refresh, and everything is still there: it came from SQLite, not the browser. The chat is gone, because it was never stored. Logging out deletes the session on the server and clears the cookie, so a refresh shows the login form again.

---

## Chapter 4: Codebase and guardrails recap (9:55 to 11:30)

### Scene 4.1: Chapter card (5 s, illustrated)

`ChapterCard`: "4. The codebase, and the rules it was built by."

### Scene 4.2: Folder map (25 s, illustrated)

**Visual.** A file tree that expands one folder at a time, each file with a one-line job:

```
pm/
|-- AGENTS.md                 Rules for humans and AI agents
|-- Dockerfile                Two-stage build
|-- docs/                     PLAN, ARCHITECTURE, DATABASE, schema.json
|-- scripts/                  start and stop, .sh and .ps1
|-- backend/app/
|   |-- main.py               Wires routes, serves the website
|   |-- auth.py               Login and sessions
|   |-- board.py              Board rules, GET and PUT
|   |-- chat.py               AI prompt and operations
|   |-- ai.py                 OpenRouter client
|   `-- db.py                 All the SQL
`-- frontend/src/
    |-- components/           App, LoginForm, KanbanBoard, ChatSidebar ...
    `-- lib/                  api.ts, useBoard.ts, kanban.ts
```

**Narration.**
> Here's the map. Six small Python files on the server, each with one job. On the website, components draw the screen and three lib files do the work: api.ts makes every call, useBoard loads and saves, and kanban.ts holds the board logic. If you read one thing next, read ARCHITECTURE.md in docs.

### Scene 4.3: The rules in AGENTS.md (25 s, illustrated)

**Visual.** Four rule cards flip in, quoted from `AGENTS.md`:

1. "Use latest versions of libraries and idiomatic approaches"
2. "Keep it simple. NEVER over-engineer, ALWAYS simplify"
3. "Be concise. Keep README minimal. No emojis ever"
4. "Identify root cause before trying a fix. Prove with evidence"

Under rule 4, an example from the project's history: "The AI said it moved cards, but hadn't. 16 test requests per host showed one host was unreliable. Fix: `OPENROUTER_PROVIDER=meta`."

**Narration.**
> AGENTS.md is the rulebook, read by every AI agent that works on this repo. Use current libraries, keep it simple, keep it short, and find the root cause before fixing anything. That last rule paid off: when the AI claimed changes it hadn't made, testing showed one model host was at fault, and the fix was one setting, not more code.

### Scene 4.4: Who can do what (15 s, illustrated)

**Visual.** The permissions matrix from `ARCHITECTURE.md`, rows filling in: logged out, user, AI. Create, edit and move are green for the AI; delete, rename columns and reorder are red.

**Narration.**
> The safeguards in one table. The AI can create, edit and move, and its changes save without approval, so the limits and the validation are what keep the board safe.

### Scene 4.5: How it's tested (20 s, illustrated)

**Visual.** Four stacked bars, filling to their counts: Vitest 57 tests, 96% line coverage; pytest 87; Playwright 21, in a throwaway container on port 8001; live AI 6, run only on request.

**Narration.**
> Four kinds of tests, each catching different problems. Unit tests for components, server tests with a fake AI, browser tests against a throwaway container so they never touch real data, and a handful of live AI tests, run by hand.

### Scene 4.6: Outro (5 s, illustrated)

**Visual.** `scripts\start.ps1`, `http://localhost:8000`, `user / password`. Then "Next: docs/ARCHITECTURE.md".

**Narration.**
> Run it, read the architecture doc, and change something. That's the best way to learn it.

---

## Data files produced in Phase 2

`remotion/public/network-trace.json`:

```json
{
  "baseUrl": "http://127.0.0.1:8002",
  "clips": {
    "01-sign-in": {
      "file": "clips/01-sign-in.webm",
      "events": [
        { "t": 1.12, "type": "request", "method": "GET", "path": "/api/me", "status": 401, "ms": 4,
          "requestBody": null, "responseBody": { "detail": "Not logged in" } },
        { "t": 9.80, "type": "action", "label": "Click Sign in" }
      ]
    }
  }
}
```

- `t` is seconds from the start of the clip's video, so Remotion can place overlays at `Math.round(t * 30)` frames.
- `action` events mark each scripted step, which helps check the sync.
- Bodies are kept whole. The overlays shorten them for display, and show a PUT's board as what changed since the previous board.
- Clip lengths are not stored. Remotion reads them from the video files in `calculateMetadata()`.

## File layout

```
remotion/                       The video's Node project
|-- capture/walkthrough.mts     Playwright capture: npm run capture
|-- capture/voice.mts           Voiceover: npm run voice
|-- public/voice/*.mp3          One voice file per scene
|-- public/clips/*.webm         Recorded clips
|-- public/network-trace.json   Recorded API calls and action markers
`-- src/
    |-- Root.tsx                The Tutorial composition, and calculateMetadata()
    |-- Tutorial.tsx            The scene order and lengths, with each scene's voice and captions
    |-- narration.json          What each scene says
    |-- trace.ts, describe.ts   Reading the trace, and turning calls into overlay lines
    |-- components/             SceneFrame, Caption, Cards, Code, Flow, LiveScene
    `-- scenes/                 Intro, Chapter1 to Chapter4
```

The capture script sits in `remotion/capture/` rather than `scripts/`, so it can use the Playwright installed in `remotion/`. `scripts/` stays for start and stop only, as `scripts/AGENTS.md` describes.

## Decisions made at approval

- **Server:** a throwaway container from the same image on port 8002, with no volume. The real board on port 8000 is never touched.
- **AI:** the real model. The capture checks its changes and fails if they are wrong.
- **Narration:** at first, captions only. A voiceover was added afterwards, using Microsoft Edge's neural voices through `edge-tts`. Only the narration text is sent to Microsoft's service.
- **Video component:** `<Video>` from `@remotion/media`, which the installed Remotion skill recommends over `<OffthreadVideo>`.
