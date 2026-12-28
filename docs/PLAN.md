# Project plan

**Status:** all ten parts are complete and merged into `main`. [ARCHITECTURE.md](ARCHITECTURE.md) explains how the app works and why each decision was made.

Work through the parts in order, ticking off steps as they are completed. A part is done when its success criteria are met. Stop for user approval at the points marked **Approval**.

## Decisions

- **Model:** read from `OPENROUTER_MODEL` in `.env`, currently `nvidia/nemotron-3.5-super-vl:free`, after the free `meta/muse-ember-1.1:free` was withdrawn. Free models only. `OPENROUTER_PROVIDER` can limit it to one host; it is unset, as the model has only one.
- **Database:** SQLite, with a `users` table and a `boards` table that holds each board as JSON.
- **AI permissions:** create, edit and move cards. It cannot delete cards, rename columns, or reorder cards within a column. Its changes are saved without approval.
- **AI changes:** the AI returns a list of operations, not a new board.
- **Chat history:** held in browser memory and sent with each request. Cleared on refresh.
- **Login:** server-side session with an HTTP-only cookie. Sessions are held in memory, so restarting the server logs users out. API routes are protected, not just the UI.
- **Container:** one image and one container on port 8000, with a named Docker volume for the database.
- **Saving:** the frontend sends the whole board with `PUT /api/board` after each change. The board is locked while the AI replies.

### API

| Route | Purpose | Login required |
| --- | --- | --- |
| `GET /api/health` | Confirm the server is up | No |
| `POST /api/login` | Log in and set the cookie | No |
| `POST /api/logout` | Log out and clear the cookie | No |
| `GET /api/me` | Current user, or 401 | Yes |
| `GET /api/board` | Read the user's board | Yes |
| `PUT /api/board` | Replace the user's board | Yes |
| `POST /api/chat` | Send a message to the AI | Yes |

## Part 1: Plan

- [x] Expand this plan
- [x] Write `frontend/AGENTS.md`
- [x] **Approval:** user approves the plan

## Part 2: Scaffolding

- [x] Create the FastAPI project in `backend/`, managed with uv, with pytest
- [x] Add `GET /api/health`
- [x] Serve a static hello world page at `/` that calls `/api/health` and shows the result
- [x] Write the `Dockerfile`, and a `.dockerignore` that excludes `.env`
- [x] Write `start.sh` and `stop.sh` (Mac, Linux), and `start.ps1` and `stop.ps1` (Windows)
- [x] Pass `.env` to the container at run time, so the key is never in the image
- [x] Update `backend/AGENTS.md` and `scripts/AGENTS.md`

**Tests**
- pytest: `/api/health` returns 200, and `/` returns HTML

**Success criteria**
- The start script serves the page at http://localhost:8000, and it shows the API result
- The stop script removes the container, and start works again afterwards
- The PowerShell scripts are run here. The shell scripts are run under Git Bash; Mac and Linux are not available to test on.

## Part 3: Add in frontend

- [x] Set Next.js to static export
- [x] Add a Node build stage to the Dockerfile and copy the export into the final image
- [x] Replace the hello world page with the exported site
- [x] Extend the unit tests: deleting cards, cancelling the add form, and `moveCard` edge cases
- [x] Point Playwright at the app running in a throwaway container with no volume on port 8001, so tests never touch real data
- [x] Added during the work: upgrade the frontend libraries, as the pinned Playwright could not install its browser and the install reported 26 vulnerabilities

**Tests**
- Vitest: all pass, with at least 80% line coverage
- Playwright: load, add, remove, rename, and drag between columns, against the container
- pytest: `/` serves the board page

**Success criteria**
- The demo board works at http://localhost:8000 from the container, with no Node server running
- All tests pass, and lint is clean

## Part 4: Fake user sign in

- [x] Add the login, logout and me routes, accepting only `user` / `password`
- [x] Add a shared dependency that returns 401 when there is no valid session
- [x] Add a login form with an error message for wrong credentials
- [x] On load, call `/api/me` and show either the login form or the board
- [x] Add a logout button to the board header

**Tests**
- pytest: correct and wrong credentials, `/api/me` with and without a session, and an old cookie rejected after logout
- Vitest: login form submits and shows errors
- Playwright: login required, wrong password, successful login, still logged in after refresh, and logout

**Success criteria**
- The board is not shown until the user logs in, nor after they log out

## Part 5: Database modeling

- [x] Write the proposed schema as JSON in `docs/schema.json`
- [x] Write `docs/DATABASE.md`: the tables, the board JSON, how the database is created, and where the file lives
- [x] **Approval:** user signs off the schema

Approved schema:

- `users`: `id`, `username` (unique)
- `boards`: `id`, `user_id` (unique for now, giving one board per user), `data` (JSON)

There is no password column, because the MVP login is hardcoded.

**Success criteria**
- The existing `BoardData` format fits the schema unchanged
- The schema supports multiple users

## Part 6: Backend

- [x] Create the database and tables on startup if they don't exist, with the demo user and the current demo board
- [x] Define the board as Pydantic models
- [x] Add `GET /api/board` and `PUT /api/board` for the logged-in user
- [x] Reject invalid boards: the five column ids must be unchanged, and every card must be in exactly one column
- [x] Mount the Docker volume in the start scripts

**Tests** (pytest, with a temporary database)
- A missing database is created, and an existing one is left alone
- Reading and updating a board, with changes surviving an app restart
- 401 without a session on both routes
- One user cannot see or change another's board
- Invalid boards are rejected and the stored board is unchanged

**Success criteria**
- All tests pass
- Board changes survive stopping and starting the container

## Part 7: Frontend + backend

- [x] Load the board from the API after login, with loading and error states
- [x] Save after adding, moving, removing, or editing a card, one save at a time so they arrive in order
- [x] Save a column rename when the user leaves the field, not on each keystroke
- [x] Add card editing (title and details), without starting a drag
- [x] Show an error if a save fails, and reload the saved board
- [x] Return to the login form on a 401
- [x] Remove the demo data from the frontend

**Tests**
- Vitest: loading, saving, editing, failed saves, and session expiry, with a mocked API
- Playwright: each kind of change is still there after a refresh, and after logging out and in

**Success criteria**
- Every board change persists across refreshes and container restarts
- All tests pass

## Part 8: AI connectivity

- [x] Add a small OpenRouter client, reading the key and model from the environment
- [x] Write a "2+2" connectivity test, kept out of the default pytest run as it makes a live call
- [x] Check whether the free Gemma model supports Structured Outputs, and record the result here. If not, try another free model, then JSON in the prompt with backend validation.
  - Result: the free Gemma does not list Structured Outputs, and was rate-limited on every try. Switched to `meta/muse-ember-1.1:free`, which follows a strict JSON schema, so Part 9 will use Structured Outputs.
  - It got 11 of 12 sample board requests right. The miss edited a card that did not exist, so Part 9 must reject unknown card ids. Optional fields in `edit_card` must allow null, meaning no change.

**Tests**
- pytest: request format, API errors, and rate limits, with OpenRouter mocked
- Live: "2+2" returns 4

**Success criteria**
- The live test passes from inside the container
- We know which approach to use for Part 9

## Part 9: AI board updates

- [x] Add `POST /api/chat`, taking the message and history
- [x] Send the AI the current board, the history, and the message
- [x] Define the response format: a reply, and an optional list of operations (`create_card`, `edit_card`, `move_card`). With no delete or rename operation, the AI permissions hold by design.
- [x] Apply all the operations or none of them, and save the board
- [x] Return the reply, and the new board if it changed
- [x] On a malformed AI response or failed call, return a clear error and leave the board alone
- [x] Added during the work: limit the model to Meta's hosting with `OPENROUTER_PROVIDER`, after requests sent to Google's kept failing
- [x] Added during the work: write `docs/ARCHITECTURE.md`, to be updated after each part

**Tests**
- pytest, with the AI mocked: reply only, each operation, several at once, unknown card or column, malformed response, failed call, and 401 without a session
- pytest: the board and history are included in the AI request
- Live: ask the AI to create, edit, and move a card

**Success criteria**
- All mocked tests pass, and the live requests change the board correctly
- No bad AI response can corrupt the board

## Part 10: AI chat sidebar

- [x] Add a chat sidebar in the project colors, with history, input, and waiting and error states
- [x] Update the board automatically when the AI changes it
- [x] Finish pending saves before sending a message, and lock board editing until the reply arrives, so neither side overwrites the other
- [x] Keep the board usable with the sidebar open, including on smaller screens
- [x] Update `frontend/AGENTS.md` and `backend/AGENTS.md`
- [x] Added during the work: move the card buttons below the text, as narrow cards split words

**Tests**
- Vitest: sending, history, waiting, errors, and board updates
- Playwright, with `/api/chat` mocked: chatting and the board updating
- Live: one full conversation in the container that changes the board

**Success criteria**
- The user can create, edit, and move cards by chatting, and the board updates without a refresh
- All tests from every part pass

## Part 11: Beyond the MVP

This lifts the MVP's limits of one user and one board. The five fixed columns stay, as they are a requirement.

- [x] Accounts: sign up, hashed passwords, sessions that expire and survive a restart, changing your password, and a limit on wrong passwords
- [x] User management for admins: create and delete users, reset passwords, and make admins
- [x] Several boards per user, on a dashboard with their progress and the cards assigned to the user
- [x] Sharing boards with editors and viewers
- [x] Cards with a priority, due date, assignee, labels, checklist, and comments
- [x] Search and filters
- [x] An activity log
- [x] Merge changes made at the same time, and show those made by others
- [x] The AI can set the new fields, except checklists
- [x] Upgrade existing databases, keeping the saved board

**Tests**
- pytest: every route with every role, upgrading an old database, and what happens when users, members, and cards are deleted. Coverage must stay above 90%
- Vitest: each page and window, merging changes, and refreshing
- Playwright: accounts, user management, sharing between two browsers, and filling in a card
- Live: due dates, priorities, and assignees

**Success criteria**
- Every test passes, and a board saved by the MVP still opens
