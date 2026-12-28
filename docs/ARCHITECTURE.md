# Architecture

How the app works, what it is built from, and why. Written for people learning from the project. It covers every part of [PLAN.md](PLAN.md).

## Contents

1. [Overview](#overview): the app in one picture
2. [Technology and tools](#technology-and-tools): what it is built with, and what each piece does
3. [Components](#components): which file does which job
4. [API](#api): how the website talks to the server
5. [End-to-end flow](#end-to-end-flow): what happens when you use the app
6. [Data model](#data-model): what is stored
7. [Roles and approval rules](#roles-and-approval-rules): who can do what
8. [Decisions](#decisions): why it was built this way
9. [Settings](#settings): the values it needs to run
10. [Running and testing](#running-and-testing): commands to try
11. [Development history](#development-history): how it was built, and what went wrong
12. [Known limits](#known-limits)
13. [Glossary](#glossary): new terms explained

**New to the project?** Read the overview and the glossary, then run the app. Next, read the flow with these files open, in this order:

1. [main.py](../backend/app/main.py): how the server is put together
2. [auth.py](../backend/app/auth.py): how accounts and login work
3. [access.py](../backend/app/access.py): who can do what to a board
4. [board.py](../backend/app/board.py) and [db.py](../backend/app/db.py): how a board is checked and saved
5. [App.tsx](../frontend/src/components/App.tsx) and [useBoard.ts](../frontend/src/lib/useBoard.ts): how the website loads and saves it
6. [chat.py](../backend/app/chat.py): how the AI changes it

## Overview

One Docker container runs one Python server (FastAPI) on port 8000. It serves both the website and the API.

```
Browser  <-->  FastAPI  <-->  SQLite file (Docker volume pm-data)
                  |
                  +------->  OpenRouter (AI)
```

| Piece | Location | Job |
| --- | --- | --- |
| Website | `frontend/` | Next.js, built into static files. Shows the login form, boards, and AI chat |
| API | `backend/app/` | Accounts, saving and sharing boards, and calling the AI |
| Scripts | `scripts/` | Start and stop the container |
| Tutorial video | `remotion/` | Explains how the app works. Separate from the app, and not in its container |

## Technology and tools

Versions are those installed when the MVP was completed. The exact ones are recorded in [package-lock.json](../frontend/package-lock.json) and [uv.lock](../backend/uv.lock).

### Languages

| Language | Used for |
| --- | --- |
| TypeScript 6.0 | The website. It is JavaScript with types, so many mistakes are caught before the code runs |
| TSX (HTML-like code in TypeScript) and CSS | What the website shows, and how it looks |
| Python 3.14 | The server |
| SQL | Reading and writing the database |
| Bash and PowerShell | The start and stop scripts: Bash for Mac and Linux, PowerShell for Windows |
| JSON | Boards, API messages, and AI replies |

### Website

| Technology | Version | Job here |
| --- | --- | --- |
| Next.js | 16.5 | Builds the website into static files |
| React | 19.3 | Builds the screen from components, and updates it when data changes |
| Tailwind CSS | 4.3 | Styles the screen using short class names |
| dnd-kit | core 6.3, sortable 10.0 | Drag and drop |
| clsx | 2.1 | Switches style classes on and off |

### Server

| Technology | Version | Job here |
| --- | --- | --- |
| FastAPI | 0.169 | Receives requests and sends each one to the right function |
| Uvicorn | 0.58 | The web server program that runs FastAPI |
| Pydantic | 2.14 | Checks that incoming data, and AI replies, have the right shape |
| SQLite | Comes with Python | The database, held in a single file |
| httpx2 | 2.18 | Sends requests to the AI service |

### AI

| Technology | Job here |
| --- | --- |
| OpenRouter | One service that gives access to many AI models |
| `nvidia/nemotron-3.5-super-vl:free` | The AI model, which is free to use |

### Development tools

| Tool | Version | Job here |
| --- | --- | --- |
| Docker | | Packages the app so it runs the same on any computer |
| Node.js and npm | Node 26 | Build and test the website, and install its libraries. Not needed once it is built |
| uv | | Installs Python and the server's libraries |
| Vitest | 5.1 | Tests the website's code |
| Testing Library and jsdom | 16.3, 31.0 | Let Vitest use components without a real browser |
| Playwright | 1.66 | Tests the whole app in a real browser |
| pytest | 9.2 | Tests the server |
| ESLint | 9.39 | Finds likely mistakes in the website's code |
| Ruff | 0.17 | Finds likely mistakes in the server's code |
| Git and GitHub | | Record every change, and store the code online |
| Claude Code | | The AI assistant used to build the app |

## Components

### Website: `frontend/src/`

The screen is a tree of components, each one a piece of the page:

```
App                          Is anyone logged in, and which page is open?
|-- LoginForm                Nobody: sign in, or create an account
|-- TopBar                   The links and Log out button on every page
|-- Dashboard                The user's boards, and the cards assigned to them
|-- AccountPage              Change your password
|-- UsersPage                Manage accounts, for admins
`-- BoardPage                One board, and everything around it
    |-- FilterBar            Search and filters
    |-- KanbanBoard          The columns, and drag and drop
    |   |-- KanbanColumn     One of the five columns
    |   |   |-- KanbanCard   One card, with its CardBadges
    |   |   `-- NewCardForm  The "Add a card" button
    |   `-- KanbanCardPreview  The card under the pointer during a drag
    |-- CardDialog           Every field of one card, and its Comments
    |-- MembersDialog        Who the board is shared with
    |-- ActivityDialog       What has changed
    `-- ChatSidebar          The AI chat
```

| Supporting file | Job |
| --- | --- |
| [app/page.tsx](../frontend/src/app/page.tsx) | The only page. It shows `App` |
| [app/layout.tsx](../frontend/src/app/layout.tsx) | The page title and fonts |
| [app/globals.css](../frontend/src/app/globals.css) | The color scheme |
| [lib/route.ts](../frontend/src/lib/route.ts) | Which page to show, from the part of the address after the `#` |
| [lib/api.ts](../frontend/src/lib/api.ts) | Every call to the server |
| [lib/useBoard.ts](../frontend/src/lib/useBoard.ts) | Loads the board, saves changes in order, and shows changes made by others |
| [lib/kanban.ts](../frontend/src/lib/kanban.ts) | The board's types, every kind of change to it, and the filters |

### Server: `backend/app/`

| File | Job |
| --- | --- |
| [main.py](../backend/app/main.py) | Starts the app, connects the routes, and serves the website |
| [auth.py](../backend/app/auth.py) | Accounts, passwords, and sessions |
| [users.py](../backend/app/users.py) | User management, for admins |
| [access.py](../backend/app/access.py) | Checks a user's role on a board |
| [boards.py](../backend/app/boards.py) | Listing, creating, and sharing boards, plus comments and activity |
| [board.py](../backend/app/board.py) | The rules for a valid board, the routes to load and save it, and describing what changed |
| [chat.py](../backend/app/chat.py) | The AI's instructions, and applying its changes to the board |
| [ai.py](../backend/app/ai.py) | Sends requests to OpenRouter, and handles its errors |
| [db.py](../backend/app/db.py) | All the SQL, and upgrading old databases |
| [demo.py](../backend/app/demo.py), [demo_board.json](../backend/app/demo_board.json) | The account and board a new database starts with |

### Packaging

| File | Job |
| --- | --- |
| [Dockerfile](../Dockerfile) | Builds the app in two stages: Node builds the website, then a Python image gets the result and the server |
| [.dockerignore](../.dockerignore) | Keeps files out of the image, including `.env` |
| [scripts/](../scripts) | Build and start the container, or stop and remove it |

## API

The website and server exchange JSON at these addresses. All but the first four need a login. Those under `/api/boards/{id}` also need a role on that board (see [Roles](#roles-and-approval-rules)).

| Route | Job |
| --- | --- |
| `GET /api/health` | Check that the server is running |
| `POST /api/register` | Create an account, and log in |
| `POST /api/login`, `POST /api/logout` | Log in or out |
| `GET /api/me` | Find out who is logged in |
| `PUT /api/me/password` | Change your password |
| `GET /api/users`, `POST /api/users` | List or create users. Admins only |
| `PATCH /api/users/{username}`, `DELETE ...` | Reset a password, make an admin, or delete a user. Admins only |
| `GET /api/boards`, `POST /api/boards` | List your boards with their progress, or create one |
| `GET /api/tasks` | List the unfinished cards assigned to you, on every board |
| `GET /api/boards/{id}` | The board's name, members, and your role |
| `PATCH /api/boards/{id}`, `DELETE ...` | Rename or delete it |
| `GET /api/boards/{id}/content` | Load the columns and cards, and their tag |
| `PUT /api/boards/{id}/content` | Save the columns and cards, with the tag of those they replace. Returns the new tag |
| `PUT /api/boards/{id}/members/{username}`, `DELETE ...` | Add a member, change their role, or remove them |
| `GET /api/boards/{id}/activity` | The latest 50 changes |
| `GET /api/boards/{id}/cards/{card}/comments`, `POST ...` | List or add comments on a card |
| `DELETE /api/boards/{id}/comments/{comment}` | Delete a comment |
| `POST /api/boards/{id}/chat` | Talk to the AI. Returns a reply, and the new content and tag if it changed |

The server also answers with a status code:

| Code | Meaning |
| --- | --- |
| 200 | It worked |
| 201 | It was created |
| 204 | It worked, and there is nothing to return |
| 401 | Not logged in, or wrong username or password |
| 403 | Your role does not allow this |
| 404 | It does not exist, or is a board that is not shared with you |
| 409 | It conflicts with something, such as a username that is taken, or a board that someone else has just changed |
| 413 | The board is too large |
| 422 | The data sent is not valid, such as a board with a missing column |
| 429 | Too many wrong passwords |
| 502 | The AI failed, or gave a reply that cannot be used |

A board's tag is a short code worked out from its contents, sent in the standard `ETag` and `If-Match` headers. A save without one is not checked.

With the app running, FastAPI's interactive list of routes is at http://localhost:8000/docs.

**Example.** If you ask the AI to "Add a card called Book venue to Backlog", it replies to the server with:

```json
{
  "reply": "I added Book venue to Backlog.",
  "operations": [
    { "type": "create_card", "column_id": "col-backlog", "title": "Book venue", "details": "",
      "priority": null, "due_date": null, "assignee": null, "labels": [] }
  ]
}
```

The server makes the change, then sends the website the reply and the new board.

## End-to-end flow

**Opening the app**

1. The browser loads the static website.
2. The website calls `GET /api/me`. A 401 means nobody is logged in, so it shows the login form.
3. Logging in, or creating an account, creates a session and sets a cookie.
4. The website shows the page named in the address: the dashboard at first, or a board at `#/boards/1`.

**Changing the board**

A card is dragged with the mouse, or on a touch screen by pressing it briefly first. From the keyboard, select it with Tab, then press Space, the arrow keys, and Space again. Escape cancels.

1. Each change is a small function, such as "set the priority of this card". It is applied to the board on screen immediately.
2. The website sends the whole board to `PUT /api/boards/{id}/content`, one save at a time.
3. The backend checks the user's role and the board, then saves it, and records what changed in the activity log. It refuses if the saved board is no longer the one that was changed, as when someone else has saved since.
4. If refused, the website loads the newer board, applies the user's changes to that, and saves again. Both people's changes are kept.
5. If a save fails for any other reason, the website shows an error, undoes the change, and reloads the saved board. The board is locked during the reload. If the session has expired, it shows the login form.

Every 10 seconds, the website also loads the board, to show changes made by others.

**Sharing a board**

1. The owner enters a username and a role, and the backend adds a row to `members`.
2. The board appears on that person's dashboard. Cards can now be assigned to them.
3. Removing them unassigns their cards. Their comments and activity stay.

**Chatting with the AI**

1. The website finishes saving any changes, and locks the board until the reply arrives. If a save fails, it stops here and says the message was not sent. Otherwise, it sends the message and earlier conversation to `POST /api/boards/{id}/chat`.
2. The backend sends the AI its instructions, today's date, the names of the board's members, the current board, the conversation, and the message.
3. The AI returns a reply and a list of operations: `create_card`, `edit_card`, or `move_card`. The list is empty if nothing should change.
4. The backend checks that the user can still edit the board, loads it again, and applies the operations. If any is invalid, it applies none of them and returns an error. It also returns an error if there were operations but the board is still the same.
5. The backend saves the board, unless another save was made since step 4, then returns the reply and the new board.
6. The website shows both and unlocks the board. If the call failed, it shows an error and puts the message back in the box, and the backend logs the cause.

## Data model

Six tables in SQLite. [DATABASE.md](DATABASE.md) has the details.

```
users --< sessions
  |
  +--< members >-- boards --< comments
                     |
                     +------< activity
```

- **users**: a username, a hashed password, and whether they are an admin.
- **sessions**: who is logged in, until when.
- **boards**: a name, and `data`: the columns and cards as JSON.
- **members**: each user's role on each board. The owner is a member too.
- **comments** and **activity**: what was said and done on a board.

A board's data has `columns` (each with an id, a title, and an ordered list of card ids) and `cards` (each with an id, a title, details, and optionally a priority, due date, assignee, labels, and checklist). The backend rejects any that breaks these rules:

- It has the same five column ids, in the same order. Titles can change.
- Every card is in exactly one column, and is stored under its own id.
- No card title, column title, label, or checklist step is blank. This applies to the AI's changes too.
- Cards are assigned only to the board's members.

Chat history is never stored in the database. It is held by the website and sent with each message, so a refresh clears it.

## Roles and approval rules

**On a board**

| | Not a member | Viewer | Editor | Owner | AI |
| --- | --- | --- | --- | --- | --- |
| See the board, comments, and activity | No | Yes | Yes | Yes | Cards only |
| Create, edit, move cards | No | No | Yes | Yes | Yes, except checklists |
| Delete or reorder cards, rename columns | No | No | Yes | Yes | No |
| Comment | No | No | Yes | Yes | No |
| Delete comments | No | No | Their own | Any | No |
| Chat with the AI | No | No | Yes | Yes | |
| Rename, share, or delete the board | No | No | No | Yes | No |
| Add or remove columns | No | No | No | No | No |

- The AI works for the user chatting, so it can only reach boards that user can edit.
- The owner cannot leave a board or pass it on. Anyone else can leave.
- **AI changes are not approved first.** They are saved as soon as the AI replies, and there is no undo. The limits above, and the checks before saving, are the safeguards. The activity log marks them as the AI's.

**On accounts**

- Anyone who can reach the app can create an account.
- Admins can list, create, and delete users, reset passwords, and make others admins. Being an admin gives no access to other people's boards.
- Admins cannot delete or demote themselves, so there is always at least one.

**While building it**

- The user approves each part before it is committed and the next one starts. They also approve merging to `main`.
- The plan (Part 1) and database schema (Part 5) needed explicit approval. Both were approved.

## Decisions

**Running the app**

| Decision | Why | Trade-off |
| --- | --- | --- |
| One container, with the backend serving a static website | Simple to run, with no Node server and no cross-site setup | The website cannot use Next.js server features |
| Port 8000 open to this machine only | The login is hardcoded, so it should not be on a network | Other devices cannot use it |
| The server answers only to `localhost` and `127.0.0.1` | Otherwise a malicious website could point its own address at this machine, and log in with the known password | Any other address must be added in `main.py` |
| `.env` passed in when the container starts | The API key is never stored in the image | `.env` must exist to start the app |
| Same folder layout in the container as in the repository | One set of paths works in both | None |
| Newest libraries, except TypeScript 6.0 and ESLint 9 | The Next.js lint tools do not support newer versions of those two yet | Revisit when they do |

**Accounts and login**

| Decision | Why | Trade-off |
| --- | --- | --- |
| Passwords hashed with scrypt, from Python's standard library | Slow to guess, even with a copy of the database, and needs no extra library | Logging in takes a moment |
| Sessions in the database, hashed, for 7 days, with an HTTP-only cookie | Logins survive a restart, a copy of the database cannot be used to log in, and page scripts cannot read the cookie | Users log in again each week |
| Changing or resetting a password ends every session | Someone else who was logged in is locked out | Other devices must log in again |
| Ten wrong passwords in a minute blocks that account's logins | Stops guessing | Someone could keep another user out by guessing wrongly |
| The demo account is an admin with a known password | The app works straight away, and existing boards stay reachable | Change it before anyone else can reach the app |
| Login enforced by the API, not the website | Anyone can load the static files, but they contain no board data | None |

**Boards and sharing**

| Decision | Why | Trade-off |
| --- | --- | --- |
| Roles checked in one file, by the type a route asks for | A route cannot read a board without a check | None |
| A board not shared with you gives the same 404 as one that does not exist | Trying ids reveals nothing | None |
| Deleting a user deletes the boards they own, after a warning | Every board has an owner | People they shared with lose those boards |
| Five fixed columns on every board | It is a requirement. The dashboard also relies on Done being the last | Boards cannot match every way of working |
| Pages chosen by the part of the address after the `#` | The website is one static file, and refresh, links, and the back button all work | Addresses are less tidy |

**Saving the board**

| Decision | Why | Trade-off |
| --- | --- | --- |
| Columns and cards stored as one JSON value | The website and AI both use whole boards | SQL cannot easily search cards |
| Website saves the whole board each time | One route covers every kind of change | A save must be refused if the board was changed elsewhere, or it would undo that change |
| Changes are functions, applied again if the board has changed | People sharing a board do not undo each other's work | If two people change the same field of the same card, the last one wins |
| Boards checked for changes every 10 seconds, not pushed | One small timer, with no open connections to manage | Changes take a few seconds to appear |
| The activity log is worked out by comparing boards | It covers every change, by people and the AI, in one place | Reordering within a column is left out, as it would be noise |
| One save at a time. Leaving the page by its links, logging out, and chatting wait for it, and stop if it fails | Saves arrive in order, and the user sees when their last change failed | The browser's back button does not wait, so a failure then is not shown |
| A failed save reloads the saved board, which is locked meanwhile | The screen always matches what is stored, and the reload cannot discard a new change | The failed change must be made again |
| Column and board names save on Enter or leaving the field | One save per rename, not one per keystroke | None |
| Boards limited to 500,000 characters | Each message sends the whole board to the AI | A very large project needs several boards |
| On touch screens, a drag starts after a quarter-second press | A swipe still scrolls the page | Dragging is slightly slower to start |
| The arrow keys move a card by its place on the board, not by screen distance | The nearest item on screen could be in the card's own column, so the card did not move | A card goes before the one it is dropped on, so reaching the end of another column takes two moves |
| A card dropped on the lower half of another goes after it, and a drop outside the columns does nothing | A card can be dropped at the end of a column, and not moved by accident | None |

**AI**

| Decision | Why | Trade-off |
| --- | --- | --- |
| AI returns operations, not a new board | It cannot delete or rename by mistake, and one bad reply cannot corrupt the board | It can only do what we define |
| No delete, rename, or reorder operations | Deleting cannot be undone, and the requirements ask only for create, edit, and move | The user does these by hand |
| AI changes saved without approval | Keeps chatting quick | There is no undo |
| A move's column is called `to_column_id`, not `column_id` | With the old name, the AI often gave the column the card was already in: 6 of 27 live tries were wrong. With the new one, 0 of 31 were | Measured on one request and one model, so check again if the model changes |
| An error if the AI's operations change nothing | The AI can say it moved a card, but name the column it was already in | Asking for something already done can also give the error |
| All operations, or none | The board never ends up half changed | One bad operation cancels the good ones |
| Access checked and board loaded again after the AI replies | Changes saved meanwhile are kept, and someone just removed from the board cannot change it | Two extra reads |
| `edit_card` has a `clear` list | Null means "no change", so it cannot also mean "remove the due date" | One more thing for the model to get right |
| The website sends the user's date | The container's clock is in UTC, so "tomorrow" could be wrong | None |
| Only the last 20 messages are sent | Long chats stay fast | The AI forgets the start of a long chat |
| Board locked while the AI replies | The website saves whole boards, so an edit made meanwhile could overwrite the AI's changes | A slow reply means a wait, of up to two minutes |
| Chat history kept in the browser only | No extra storage | A refresh clears it |
| Failed messages go back in the box, and out of the history | Easy to retry, and the AI never sees half an exchange | None |
| AI failures logged with their cause, but never the API key | A wrong key, a withdrawn model, and an outage look alike to the user, but need different fixes | The log can include text from the AI's reply |
| Structured Outputs with a strict schema | The reply can be read reliably | Fewer models to choose from |
| Model `nvidia/nemotron-3.5-super-vl:free` | Free, supports strict schemas, and passed 18 of 18 live tests. It replaced `meta/muse-ember-1.1:free` when that stopped being free. The free GLM 5.3 and Intellect 4 were rate-limited | Free models can be busy, or be withdrawn |
| `OPENROUTER_PROVIDER` kept, but unset | The model has one host, NVIDIA. The setting was added when the earlier model was unreliable on Google's hosting | None |
| Model and provider set in `.env` | They can change without code edits | Change both together: the provider must host the model |

**Screen layout**

| Decision | Why | Trade-off |
| --- | --- | --- |
| Chat is a sidebar on large screens, and covers the bottom half of small ones | The board stays usable while chatting | The columns may need to be scrolled sideways |
| Card buttons sit below the text | Beside it, narrow cards split words in the middle | Cards are slightly taller |

**Repository**

| Decision | Why | Trade-off |
| --- | --- | --- |
| Agent skills listed in `skills-lock.json`, not stored in Git | They were 510 third-party files, each stored twice. The lock pins the exact version | A new copy of the project must restore them, as [remotion/README.md](../remotion/README.md) explains |
| The video's recordings and audio stored in Git | The video can be rendered without Docker, the AI, or the voice service | They take 23 MB |

**Testing**

| Decision | Why | Trade-off |
| --- | --- | --- |
| Browser tests in a throwaway container, four at a time, each with its own account | They never touch the real board, or each other's | They need Docker |
| Tests that call the real AI run only on request | They are slow, need a key, and can fail when the model is busy | They must be run by hand |

## Settings

Settings are in a file named `.env` in the project root. Copy [.env.example](../.env.example) to create it. It holds a secret key, so Git ignores it and it must never be shared.

| Name | Job | Needed |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | The secret key for OpenRouter | For the AI chat |
| `OPENROUTER_MODEL` | Which AI model to use | For the AI chat |
| `OPENROUTER_PROVIDER` | Limits the model to one host, such as `nvidia` | Optional |

```
OPENROUTER_API_KEY=your-key-here
OPENROUTER_MODEL=nvidia/nemotron-3.5-super-vl:free
```

After changing it, run the start script again. If the AI chat fails, `docker logs pm` shows why.

## Running and testing

### Running the app

You need Docker and the `.env` file above.

| | Windows (PowerShell) | Mac and Linux |
| --- | --- | --- |
| Start | `scripts\start.ps1` | `bash scripts/start.sh` |
| Stop | `scripts\stop.ps1` | `bash scripts/stop.sh` |

Open http://localhost:8000 and log in with `user` and `password`, or create an account.

Boards survive stopping and starting. To start again with only the demo board, stop the app and run `docker volume rm pm-data`. This deletes every account and board for good.

### Developing without Docker

To see changes to the website as you save them, run the API and the website's development server side by side. [frontend/README.md](../frontend/README.md) has the commands. The development server forwards `/api` to the API, so the browser sees one site, as in the container. It uses its own database, `data/pm.db`, and like the container, only this machine can reach it.

### Tests

There are several kinds, as each finds different problems. The results are from 2026-12-27.

| Kind | What it checks | Tool | Result |
| --- | --- | --- | --- |
| Website unit tests | Components and logic, with a pretend server | Vitest | 144 of 144 passed, covering 93% of lines |
| Server tests | Routes, rules, and the database, with a pretend AI | pytest | 233 of 233 passed, covering 100% of lines |
| End-to-end tests | The whole app in a real browser, with pretend AI replies | Playwright | 40 of 40 passed |
| Live AI tests | The real AI | pytest | 8 of 8 passed. One needed a second try, as the model's host failed |

Besides Docker, the tests need Node.js and uv.

| To run | In folder | Command |
| --- | --- | --- |
| First-time setup | `frontend/` | `npm ci`, then `npx playwright install chromium` |
| Website unit tests | `frontend/` | `npm run test:unit` |
| Website code check | `frontend/` | `npm run lint` |
| Server code check | `backend/` | `uv run ruff check` |
| End-to-end tests | `frontend/` | `npm run test:e2e` |
| Server tests | `backend/` | `uv run pytest --cov` (run `npm run build` in `frontend/` first) |
| Live AI tests | `backend/` | `uv run --env-file ../.env pytest -m live` |

GitHub Actions runs both code checks, the type check, and all but the live AI tests on every push ([ci.yml](../.github/workflows/ci.yml)). The live tests stay out so that the API key is never stored on GitHub, and so that pushes do not use up the daily AI allowance.

## Development history

The project began as a website-only demo board that saved nothing. It became a full app in ten parts, each tested and approved before the next. An eleventh then went beyond the MVP. [PLAN.md](PLAN.md) has the full checklist.

| Part | What it added | Main technology |
| --- | --- | --- |
| 1. Plan | The detailed plan | |
| 2. Scaffolding | A first server, in a container, with start and stop scripts | FastAPI, uv, Docker |
| 3. Add in frontend | The demo board, served from the container | Next.js static export, Playwright |
| 4. Sign in | Login and logout | Session cookies |
| 5. Database modeling | The database design, on paper | SQL, JSON |
| 6. Backend | Storing and checking boards | SQLite, Pydantic |
| 7. Frontend + backend | Changes that are saved, and card editing | React, fetch |
| 8. AI connectivity | A connection to the AI | OpenRouter, httpx2 |
| 9. AI board updates | An AI that can read and change the board | Structured Outputs |
| 10. AI chat sidebar | The chat on screen | React |
| 11. Beyond the MVP | Accounts, many shared boards, fuller cards, comments, and activity | SQLite, React |

### Problems and lessons

| Problem | Cause | Fix | Lesson |
| --- | --- | --- | --- |
| The test browser would not install | An old Playwright version did not work with Node 26 | Upgraded the libraries, which also cleared 26 security warnings | Keep libraries current |
| Unit tests failed with "Invalid Chai property" | Running from `c:\` instead of `C:\` loaded Vitest twice | Changed the test setup so it does not matter | One file reached by two paths can count as two |
| React reported that the page did not match | dnd-kit gave an element different ids at build time and in the browser | Gave it a fixed id | Pages built ahead of time must match what the browser draws |
| The first AI model was unusable | It was rate-limited, and did not list Structured Outputs | Switched models | Test an outside service before building on it |
| The AI said it had moved cards, but had not | One of the companies hosting the model was unreliable | Used only the reliable host | Measure before deciding: 16 requests to each host showed the cause |
| The AI chat failed with "The AI service returned an error" | OpenRouter withdrew the free version of the model, and returned a 404 | Switched to another free model that passed the live tests | Free services can change; read the real error before fixing anything |
| Words split in the middle on narrow cards | Buttons beside the text left too little room | Moved the buttons below | Look at the real screen, as tests miss layout problems |

## Known limits

- **Wrong claims:** the AI can say it did something without listing the right operation. It used to name the wrong column in about one move in five, until a field was renamed (see [Decisions](#decisions)). The user is told if nothing changed at all, but not if the AI lists no operation, or if only some of several changes are wrong.
- **Dropped connections:** if the connection drops after the AI's changes are saved but before the reply arrives, the website still shows the old board. They appear within 10 seconds.
- **Open edits:** if someone else deletes a card while you are editing it, its window closes and your text is lost.
- **Changed roles:** if your role changes while a board is open, the page shows the old one until it is refreshed. The server uses the new one straight away.
- **Forgotten passwords:** there is no email, so an admin must reset them.
- **Instructions in cards:** card text is sent to the AI, so a card could contain instructions that influence it. The operation limits cap the damage.
- **Privacy:** board content and chat messages go to OpenRouter and the model's host.
- **Screen readers:** while a card is moved, it is announced by its id, such as "card-1", not its title.
- **Tutorial video:** it shows the single-user version, and its recording script (`remotion/capture`) needs updating for this one.
- **Mac and Linux:** the scripts have only been tested in Git Bash on Windows.

## Glossary

| Term | Meaning |
| --- | --- |
| API | The set of addresses a program offers so others can use it |
| Backend, or server | The part that runs out of sight: here, the Python program |
| Component | A reusable piece of a web page, such as a card |
| Container | A running copy of an image, kept separate from the rest of the computer |
| Cookie | A small value the browser keeps and sends back with each request |
| Endpoint, or route | One address in an API, such as `/api/board` |
| Environment variable | A setting given to a program from outside its code |
| Frontend | The part you see and click: here, the website |
| HTTP-only cookie | A cookie that scripts on the page cannot read, so they cannot steal it |
| Image | An app packaged with everything it needs to run |
| JSON | A text format for data that many languages can read |
| Kanban board | Cards arranged in columns, one for each stage of work |
| MVP | Minimum viable product: the smallest version that is useful |
| Operation | One change the AI asks for, such as moving a card |
| Schema | A description of the shape data must have |
| Session | The server's record that someone is logged in |
| Static site | A website built ahead of time into plain files |
| Structured Outputs | An AI feature that makes replies follow a schema |
| Volume | Docker storage that outlives the container |
