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
4. If the save fails, the website shows an error, undoes the change, and reloads the saved board. If the session has expired, it shows the login form.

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
- Every card is in exactly one column, and is stored under its own id.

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

- The user approves each part before it is committed and the next one starts. They also approve merging to `main`.
- The plan (Part 1) and database schema (Part 5) needed explicit approval. Both were approved.

## Decisions

**Running the app**

| Decision | Why | Trade-off |
| --- | --- | --- |
| One container, with the backend serving a static website | Simple to run, with no Node server and no cross-site setup | The website cannot use Next.js server features |
| Port 8000 open to this machine only | The login is hardcoded, so it should not be on a network | Other devices cannot use it |
| `.env` passed in when the container starts | The API key is never stored in the image | `.env` must exist to start the app |
| Same folder layout in the container as in the repository | One set of paths works in both | None |
| Newest libraries, except TypeScript 6.0 and ESLint 9 | The Next.js lint tools do not support newer versions of those two yet | Revisit when they do |

**Login**

| Decision | Why | Trade-off |
| --- | --- | --- |
| Hardcoded login, with no passwords in the database | It is all the MVP needs | Real logins need a password column |
| Sessions in memory, with an HTTP-only cookie | No extra storage, and page scripts cannot read the cookie | Restarting logs users out |
| Login enforced by the API, not the website | Anyone can load the static files, but they contain no board data | None |

**Saving the board**

| Decision | Why | Trade-off |
| --- | --- | --- |
| Board stored as one JSON value | The website and AI both use whole boards | SQL cannot easily search cards |
| Website saves the whole board each time | One route covers every kind of change | With two tabs open, the last save wins |
| One save at a time, and logging out waits for it | Saves arrive in order, and a last-second change is not lost | None |
| A failed save reloads the saved board | The screen always matches what is stored | The failed change must be made again |
| Column names save on Enter or leaving the field | One save per rename, not one per keystroke | None |
| A card cannot be dragged while it is being edited | The whole card is the drag handle, so selecting text would move it | None |

**AI**

| Decision | Why | Trade-off |
| --- | --- | --- |
| AI returns operations, not a new board | It cannot delete or rename by mistake, and one bad reply cannot corrupt the board | It can only do what we define |
| No delete, rename, or reorder operations | Deleting cannot be undone, and the requirements ask only for create, edit, and move | The user does these by hand |
| AI changes saved without approval | Keeps chatting quick | There is no undo |
| All operations, or none | The board never ends up half changed | One bad operation cancels the good ones |
| Board loaded again after the AI replies | Changes saved meanwhile, such as from another tab, are kept | One extra read |
| Board locked while the AI replies | The website saves whole boards, so an edit made meanwhile could overwrite the AI's changes | A slow reply means a wait, of up to two minutes |
| Chat history kept in the browser only | No extra storage | A refresh clears it |
| Failed messages go back in the box, and out of the history | Easy to retry, and the AI never sees half an exchange | None |
| Structured Outputs with a strict schema | The reply can be read reliably | Fewer models to choose from |
| Model `meta/muse-ember-1.1:free` | Free, and supports strict schemas. The free Gemma was rate-limited, and NVIDIA's free model made mistakes the backend cannot detect | Free models can be busy |
| Only Meta's hosting of that model (`OPENROUTER_PROVIDER`) | In 16 test requests each, Meta's got all 16 right. Google's got 5 right and 9 wrong, with 2 rate-limited | No fallback if Meta's is down |
| Model and provider set in `.env` | They can change without code edits | Change both together: the provider must host the model |

**Screen layout**

| Decision | Why | Trade-off |
| --- | --- | --- |
| Chat is a sidebar on large screens, and covers the bottom half of small ones | The board stays usable while chatting | The columns may need to be scrolled sideways |
| Card buttons sit below the text | Beside it, narrow cards split words in the middle | Cards are slightly taller |

**Testing**

| Decision | Why | Trade-off |
| --- | --- | --- |
| Browser tests in a throwaway container, one at a time | They never touch the real board, and they share one user | They need Docker, and are slower |
| Tests that call the real AI run only on request | They are slow, need a key, and can fail when the model is busy | They must be run by hand |

## Known limits

- **Wrong claims:** the AI can say it did something without listing the operation, and the backend cannot detect this. It has not been seen in testing since the provider was limited to Meta's.
- **Dropped connections:** if the connection drops after the AI's changes are saved but before the reply arrives, the website still shows the old board. Saving another change before refreshing would overwrite the AI's.
- **Open edits:** if the AI moves a card while its edit form is open, unsaved text in the form is lost.
- **Instructions in cards:** card text is sent to the AI, so a card could contain instructions that influence it. The operation limits cap the damage.
- **Privacy:** board content and chat messages go to OpenRouter and the model's host.
- **Long chats:** the whole conversation is sent with every message, so long ones could get slow.
- **Mac and Linux:** the scripts have only been tested in Git Bash on Windows.
