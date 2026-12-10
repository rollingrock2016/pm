# Architecture

How the app works today, and why. Current as of Part 10, when the MVP was completed.

## Overview

One Docker container runs one Python server (FastAPI) on port 8000. It serves both the website and the API.

```
Browser  <-->  FastAPI  <-->  SQLite file (Docker volume pm-data)
                  |
                  +------->  OpenRouter (AI)
```

| Piece | Location | Job |
| --- | --- | --- |
| Website | `frontend/` | Next.js, built into static files. Shows the login form, board, and AI chat |
| API | `backend/app/` | Login, saving boards, and calling the AI |
| Scripts | `scripts/` | Start and stop the container |

## End-to-end flow

**Opening the app**

1. The browser loads the static website.
2. The website calls `GET /api/me`. A 401 means nobody is logged in, so it shows the login form.
3. Logging in creates a session and sets a cookie.
4. The website calls `GET /api/board` and shows the board.

**Changing the board**

1. The change appears on screen immediately.
2. The website sends the whole board to `PUT /api/board`, one save at a time.
3. The backend checks the board and saves it.
4. If the save fails, the website shows an error and reloads the saved board. If the session has expired, it shows the login form.

**Chatting with the AI**

1. The website finishes saving any changes, and locks the board until the reply arrives. It then sends the message and earlier conversation to `POST /api/chat`.
2. The backend sends the AI its instructions, the current board, the conversation, and the message.
3. The AI returns a reply and a list of operations: `create_card`, `edit_card`, or `move_card`. The list is empty if nothing should change.
4. The backend loads the board again and applies the operations. If any is invalid, it applies none of them and returns an error.
5. The backend saves the board, then returns the reply and the new board.
6. The website shows both and unlocks the board. If the call failed, it shows an error and puts the message back in the box.

## Data model

Two tables in SQLite. [DATABASE.md](DATABASE.md) has the details.

- **users**: `id`, `username`
- **boards**: `id`, `user_id`, `data`. One per user; `data` is the whole board as JSON.

A board has `columns` (each with an id, a title, and an ordered list of card ids) and `cards` (each with an id, a title, and details). The backend rejects any board that breaks these rules:

- It has the same five column ids, in the same order. Titles can change.
- Every card is in exactly one column.

Two things are never stored in the database:

- **Sessions** are in the server's memory, so a restart logs everyone out.
- **Chat history** is held by the website and sent with each message, so a refresh clears it.

## Roles and approval rules

**In the app**

| | Logged out | User | AI |
| --- | --- | --- | --- |
| See the board | No | Own board only | The board of the user chatting |
| Create, edit, move cards | No | Yes | Yes, through operations |
| Delete cards | No | Yes | No |
| Rename columns | No | Yes | No |
| Reorder cards within a column | No | Yes | No |
| Add or remove columns | No | No | No |

- There is one account, `user`, and no admin role.
- **AI changes are not approved first.** They are saved as soon as the AI replies, and there is no undo. The limits above, and the checks before saving, are the safeguards.

**While building it**

- The user approves each part before it is committed and the next one starts.
- The plan (Part 1) and database schema (Part 5) needed explicit approval. Both were approved.

## Decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| One container, with the backend serving a static website | Simple to run, with no Node server and no cross-site setup | The website cannot use Next.js server features |
| Port 8000 open to this machine only | The login is hardcoded, so it should not be on a network | Other devices cannot use it |
| Sessions in memory, with an HTTP-only cookie | No extra storage, and page scripts cannot read the cookie | Restarting logs users out |
| Board stored as one JSON value | The website and AI both use whole boards | SQL cannot easily search cards |
| Website saves the whole board each time | One route covers every kind of change | With two tabs open, the last save wins |
| AI returns operations, not a new board | It cannot delete or rename by mistake, and one bad reply cannot corrupt the board | It can only do what we define |
| Board loaded again after the AI replies | A reply can take seconds, and changes made meanwhile are kept | One extra read |
| Board locked while the AI replies | The website saves whole boards, so an edit made meanwhile could overwrite the AI's changes | A slow reply means a wait |
| All operations, or none | The board never ends up half changed | One bad operation cancels the good ones |
| Structured Outputs with a strict schema | The reply can be read reliably | Fewer models to choose from |
| Model `meta/muse-ember-1.1:free` | Free, and supports strict schemas. The free Gemma was rate-limited, and NVIDIA's free model made mistakes the backend cannot detect | Free models can be busy |
| Only Meta's hosting of that model (`OPENROUTER_PROVIDER`) | In testing, Meta's got 16 of 16 requests right and Google's got 5 of 16 | No fallback if Meta's is down |
| Model and provider set in `.env` | They can change without code edits | Change both together: the provider must host the model |
| Browser tests in a throwaway container | They never touch the real board | They need Docker |

## Known limits

- The AI can say it did something without listing the operation. The backend cannot detect this, though pinning the provider made it rare.
- Text on cards is sent to the AI, so a card could contain instructions that influence it. The operation limits cap the damage.
- Board content and chat messages go to OpenRouter and the model's host.
