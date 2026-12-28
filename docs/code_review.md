# Code review

Reviewed on 2026-12-20, at commit `b8e7d43` plus the uncommitted files in the working tree. Checked again on 2026-12-26, at commit `bad2cd9`: A1 and A2 were fixed and A9 had changed. A3 to A14, A15 (except the gray text), A17, and the host check in A16 have been fixed since. Everything else is still open.

**Update, 2026-12-27:** this review covers the single-user MVP. Part 11 of [PLAN.md](PLAN.md) has since changed much of the code. Of A16, it added hashed passwords, a limit on login attempts, sessions that expire, and limits on the size of boards, messages, and chat history. The `Secure` cookie flag with HTTPS, and running the container as a non-root user, are still open. A2 and A10 now work differently: changes are merged rather than refused, so an open edit no longer closes.

## Summary

The code is in good shape: small, clearly divided, well tested, and close to its documentation. Login is enforced on the server, SQL is parameterised, the API key stays out of Git and the image, and a bad AI reply cannot corrupt the board.

No critical problems were found. The two high-priority bugs, a wrong drop position (A1) and an edit form that undid the AI's changes (A2), are fixed and have tests.

Failed saves that were not reported (A3), and AI failures that left no trace in the logs (A6), are fixed too, as are dragging by touch and keyboard (A4, A5), blank titles from the AI (A7), the development server (A8), and the duplicated files (A9). So is a problem found later, where the AI said it moved a card but did not (A17). The actions left are low priority, or for wider use.

Every automated check passes, so the tests do not cover any of the open problems.

## Actions

Effort: S is a few lines, M is a larger change with tests.

| # | Priority | Action | Effort |
| --- | --- | --- | --- |
| A1 | High | Let cards be dropped at the end of another column. **Fixed** | S |
| A2 | High | Stop an open edit form from overwriting the AI's changes. **Fixed** | S |
| A3 | Medium | Always tell the user when a change was not saved. **Fixed** | M |
| A4 | Medium | Make drag and drop work on touch screens. **Fixed** | S |
| A5 | Medium | Make drag and drop work from the keyboard. **Fixed** | S |
| A6 | Medium | Report missing AI settings clearly, and log AI failures. **Fixed** | S |
| A7 | Medium | Reject blank titles from the AI. **Fixed** | S |
| A8 | Medium | Fix or remove `npm run dev`, which cannot reach the API. **Fixed** | S |
| A9 | Medium | Remove the duplicated skills from the repository. **Fixed** | S |
| A10 | Low | Refuse saves based on an outdated board. **Fixed** | S |
| A11 | Low | Make the start and stop scripts more reliable. **Fixed** | S |
| A12 | Low | Update dependencies. **Fixed** | S |
| A13 | Low | Correct outdated documentation. **Fixed** | S |
| A14 | Low | Add the missing tests, and run them in CI. **Fixed** | M |
| A15 | Low | Small cleanups. **Fixed**, except the gray text | S |
| A17 | Medium | Handle AI moves that name the wrong column. **Fixed** | S |
| A16 | Before wider use | Harden login and the server | M |

## High priority

### A1. Cards cannot be dropped at the end of another column

**Status:** fixed. See the status note under A2.

**Where:** `moveCard` in [kanban.ts](../frontend/src/lib/kanban.ts), and `DndContext` in [KanbanBoard.tsx](../frontend/src/components/KanbanBoard.tsx)

**Problem:** `closestCorners` almost always picks a card rather than the column, as a card's corners are nearer. `moveCard` then always inserts *before* that card.

**Evidence:** `card-1` was dragged to Done, which held cards 7 and 8.

| Dropped | Expected | Actual |
| --- | --- | --- |
| Below the last card | 7, 8, 1 | 7, 1, 8 |
| Near the bottom of the column | 7, 8, 1 | 7, 1, 8 |
| On the page header, outside the board | No move | 1, 7, 8 |

The last row has the same cause: `closestCorners` always finds a target, however far away.

**Fix:** In `handleDragEnd`, insert after the target card when the dragged card's centre is below the target's centre. Use a collision rule that returns nothing outside the board, such as `pointerWithin`. Add a browser test for each row above.

### A2. Saving an open edit form undoes the AI's change

**Status:** fixed. `KanbanBoard` now finds no target outside the columns, and places a card after the one it is dropped on if its middle is lower (A1). `KanbanCard` closes its form if the card changes while it is open (A2). New tests: three unit tests, and four browser tests, three of which fail on the old code.

**Where:** [CardForm.tsx](../frontend/src/components/CardForm.tsx), [KanbanCard.tsx](../frontend/src/components/KanbanCard.tsx)

**Problem:** The form copies the card's text when it opens and never refreshes it. The board lock does not help, because the form is still open when the board unlocks.

**Evidence:** With the edit form open on `card-1`, the AI changed its title to "AI title". The form still showed the old title. Pressing Save put the old title and details back, with no warning.

**Fix:** The simplest option is to close open edit forms when an AI board arrives. For example, give the `section` in `KanbanBoard` a `key` that changes in `showSavedBoard`. Unsaved text in the form is then lost, which is already the documented behaviour for moves. Add a unit test.

## Medium priority

### A3. Some failed saves are never reported

**Status:** fixed. `waitForSaves` now reports whether the save worked. If it failed, `KanbanBoard` does not log out or send the chat message, and the error stays on screen. The board is locked while it reloads, and `updateBoard` ignores a drag that finishes meanwhile. New tests: three unit tests, which fail on the old code, and one browser test.

**Where:** [useBoard.ts](../frontend/src/lib/useBoard.ts), [KanbanBoard.tsx](../frontend/src/components/KanbanBoard.tsx)

A failed save normally shows a message. In three cases, all reproduced, the change was lost and no message remained:

- **Another change while the board reloads.** `updateBoard` clears the error, then the reload discards the new change.
- **Sending a chat message while the save is failing.** The message is still sent, and `showSavedBoard` clears the error when the AI changes the board. The AI also acts on a board without the user's change.
- **Logging out while the save is failing.** The user is logged out anyway. ARCHITECTURE.md says a last-second change is not lost.

**Fix:** Have `waitForSaves` report whether the save worked. If not, do not send the chat or log out, and leave the error showing. Lock the board during the reload, as is already done for the AI.

### A4. Cards cannot be dragged on touch screens

**Status:** fixed as suggested, with a 250ms press. Two browser tests cover a drag and a swipe. Not tried on a real phone.

**Where:** [KanbanBoard.tsx](../frontend/src/components/KanbanBoard.tsx), [KanbanCard.tsx](../frontend/src/components/KanbanCard.tsx)

**Problem:** Cards have no `touch-action` style, so the browser treats the gesture as a scroll and cancels the drag.

**Evidence:** In an emulated Pixel 7, the page scrolled 225px, the browser sent `pointercancel`, and the card did not move. The layout supports small screens, so this matters.

**Fix:** Replace `PointerSensor` with `MouseSensor`, plus `TouchSensor` with a short press delay. Setting `touch-action: none` on the whole card would stop people scrolling the page.

### A5. Cards cannot be moved from the keyboard

**Status:** fixed, but not with `sortableKeyboardCoordinates`. It picks the nearest item on screen, which could be the card's own column, so pressing Left in Done did nothing. `findArrowTarget` in `kanban.ts` uses the card's place on the board instead. Cards have the role `group`. Unit tests cover the targets, and six browser tests cover the keys. Screen readers still hear card ids rather than titles.

**Where:** [KanbanBoard.tsx](../frontend/src/components/KanbanBoard.tsx)

**Problem:** dnd-kit tells screen reader users to "press the space bar" to pick up a card, but no `KeyboardSensor` is set up, so nothing happens. This was confirmed in a browser.

**Fix:** Add `KeyboardSensor` with `sortableKeyboardCoordinates`. The collision rule added for A1 already falls back to `closestCorners` for keyboard drags, which have no pointer. Each card also has the role `button` while containing two buttons, which assistive tools handle badly; override the role with `attributes: { role: "group" }`.

### A6. AI failures are hard to diagnose

**Status:** fixed. Missing settings give the message "The AI is not set up". `chat` logs each failure once, with OpenRouter's status and reply. For connection errors only the type is logged, as the text can contain the key. Checked on a running server with a wrong key, a missing model, and malformed keys.

**Where:** [ai.py](../backend/app/ai.py), [chat.py](../backend/app/chat.py)

- **Missing settings give misleading errors.** Without `OPENROUTER_MODEL`, the server returns a bare 500. Without `OPENROUTER_API_KEY`, the user sees "The AI service returned an unexpected reply", because the `KeyError` is caught along with errors from the reply.
- **Nothing is logged.** The status code and body from OpenRouter are discarded, so a wrong key, a retired model, and an outage look the same. This has already happened once: the previous free model was withdrawn, and the user saw only "The AI service returned an error".

**Fix:** Read the settings before the `try`, and raise an `AIError` such as "The AI is not set up" if either is missing. Log the original error once, where `chat` catches `AIError`. Do not log the request headers, as they contain the key.

### A7. The AI can save blank titles

**Status:** fixed as suggested, with a `Title` type in `board.py`. The saved board had no blank titles. New tests: two for boards, and four for AI operations. The live tests pass with the new schema.

**Where:** [chat.py](../backend/app/chat.py), [board.py](../backend/app/board.py)

**Problem:** The website requires a card title, but the server does not. Operations with the titles `""` and `"   "` were both accepted and saved. The API also accepts a blank column title.

**Fix:** Define one non-blank title type in `board.py` and use it for cards, columns, and AI operations. Check first that no saved board has a blank title, as it would no longer load. Run the live tests afterwards, since this changes the schema sent to the model.

### A8. The documented dev server does not work

**Status:** fixed. In development only, `next.config.ts` forwards `/api` to port 8000, and allows for slow AI replies. The server now accepts connections from this machine only, as it can reach the API. Checked by hand in a browser: login, a save, and a 35-second AI reply. There is no automated test.

**Where:** [frontend/README.md](../frontend/README.md), [next.config.ts](../frontend/next.config.ts)

**Problem:** `npm run dev` serves the website on port 3000, but nothing forwards `/api` to the backend. `/api/me` returns 404, so the page can only show "Could not reach the server". Trying a change means rebuilding the site or image.

**Fix:** Add a development-only rewrite of `/api` to `http://127.0.0.1:8000`, and document running the backend alongside it. Otherwise, remove the command from the documentation.

### A9. The repository holds duplicated and generated files

**Status:** fixed, except that the media stays.

- **Skills:** `.agents/` and `.claude/skills/` held the same 255 files each. Git now ignores both. The old `skills-lock.json` could not restore them: a strict install failed, and a normal one fetched a newer version. It now pins the upstream commit they came from, and a strict install in an empty folder gave back identical files.
- **Media:** `remotion/public` is 23 MB, and stays. It is already in the Git history, so removing it would not make the repository smaller.
- **Tutorial:** the script and scenes now name the current model and test counts. The narration of `data-and-ai` changed, so run `npm run voice data-and-ai`, and render the video again.
- **Documentation:** ARCHITECTURE.md now covers `remotion/`.

### A17. The AI sometimes says it moved a card, but did not

**Status:** fixed, in two ways. First, the move's `column_id` is now `to_column_id`, as the old name did not say which column it meant. With the old name, 6 of 27 live tries at this move were wrong. With the new one, 0 of 31 were. Second, the user is told if it still happens. If the AI's operations leave the board as it was, the server returns an error. A move to the card's own column is ignored rather than rejected, so that "move everything to Done" still works when a card is already there. A wrong move among several correct ones is still not reported.

**Where:** `test_move_using_the_history` in [test_ai_live.py](../backend/tests/test_ai_live.py), and `apply` in [chat.py](../backend/app/chat.py)

Found on 2026-12-26, when that live test failed.

**Problem:** Asked to move a card from Done to Review, the model replied that it had, but its operation named `col-done`, where the card already was. The server accepted this, so the user was told of a move that did not happen.

**Evidence:** The test was repeated 12 times, and this happened twice: once in six on `main`, and once in six with the changes made that day. So those changes are not the cause.

**Fix:** Report it, so the user can try again, and use a clearer field name. Measure over many runs, as one pass proves little.

## Low priority

### A10. The chat can overwrite a save made at the same moment

**Status:** fixed, along with the wider "last save wins" problem between tabs.

**Problem:** the chat loads and saves the board in two steps. A save from another tab in between was lost.

**Fix:** a save now names the board it replaces, and is refused if that is no longer the saved one. The website then shows an error and reloads the board. The first suggestion here, a single transaction, was not enough: the other tab's save would only have waited, and then overwritten the AI's change instead.

### A11. Start and stop scripts

**Status:** fixed. The start scripts check for `.env` before doing anything, and wait for `/api/health`. If the app does not answer, they show its log and fail. The stop scripts succeed when there is nothing to stop, and still shut the app down gracefully. All four were tried on Windows with a copy of the app: without `.env`, normally, with a crash, and stopping twice. They have not been tried on a Mac or Linux.

### A12. Dependencies

**Status:** fixed on 2026-12-27. Every package in `frontend`, `backend`, and `remotion` was updated, except those held back below, and `npm audit` reports nothing.

- Holding TypeScript at 6.0 and ESLint at 9 in `frontend` is deliberate and documented.
- In `remotion`, `@types/react`, `@types/web`, ESLint, Prettier, and TypeScript are still at the exact versions set there. They are only used in development, and work.

### A13. Documentation

**Status:** fixed. AGENTS.md no longer names an unused model or calls the app a demo, and the override in CLAUDE.md is gone. There is a README and an `.env.example` in the project root.

### A14. Tests and CI

**Status:** fixed.

- [ci.yml](../.github/workflows/ci.yml) runs the linters, the type check, and the three offline test suites on every push.
- Browser tests now cover reordering within a column with the mouse, as well as by touch and keyboard.
- Ruff checks the server's code, as ESLint does the website's.
- `handleDragEnd` still has no unit test, by choice. The browser tests cover it with real drags, which a unit test would have to fake.

### A15. Small cleanups

**Status:** fixed, except for the gray text, which is a design decision.

- A card added without details is now saved with empty details. "No details yet." is only shown on screen.
- A column with one card says "1 card".
- The column title field is underlined in blue while it is being edited.
- `moveCard` has one path for all moves, without the checks that could never be true. It gave the same result as the old code for every move on 100 generated boards.
- `board.load_board` is shared by the board and chat routes.
- The five unused SVG files, and the duplicate `test` script, are deleted.

**Open:** the gray `#888888` on white has a contrast of about 3.5:1, below the 4.5:1 accessibility guideline for small text. It is a project color.

### A16. Before anyone else uses it

These are acceptable now, because the app is limited to this computer and has one hardcoded login. They become necessary if either changes:

- Store hashed passwords, and limit login attempts.
- Expire sessions. Each login adds one that stays until logout or a restart.
- Set the `Secure` flag on the cookie, and serve over HTTPS.
- Limit the size of boards, messages, and chat history. A 20 MB card was accepted, and would be sent to the AI with every message.
- Run the container as a non-root user.
- Check the `Host` header. **Fixed:** the server only answers to `localhost` and `127.0.0.1`, so a malicious website cannot use DNS rebinding to reach it. Any other address must be added in `main.py`. The development server on port 3000 does not have this check.

## What works well

- **AI safety by design:** the AI can only send three kinds of operation, checked against a strict schema, and either all or none apply.
- **Server-side rules:** one validator protects the board, whoever sends it.
- **Ordered saves:** the save queue is short and prevents saves arriving out of order.
- **Tests that matter:** invalid boards, user isolation, rollback, and malformed AI replies are all covered, and browser tests never touch real data.
- **Secrets:** `.env` is ignored by Git and Docker, and no OpenRouter key appears in the Git history.
- **Documentation:** ARCHITECTURE.md explains decisions and admits most limits.

## How this was checked

Results are from 2026-12-27.

| Check | Result |
| --- | --- |
| Server tests | 107 of 107 passed |
| Website unit tests | 77 of 77 passed, covering 93% of lines |
| Browser tests | 36 of 36 passed, in the container |
| ESLint and type check, `frontend` and `remotion` | Clean |
| Ruff, `backend` | Clean |
| Live AI tests | 6 of 6 passed |

In the first review, all the app's source, tests, scripts, and configuration were read. Problems described as confirmed or reproduced were triggered then, against a separate server with a temporary database and a fake AI. A11 comes from reading the scripts, not from running them. The second check read the code behind each open action and found it unchanged, but did not reproduce the problems again.

In `remotion/`, the capture scripts, narration, and main logic were read, but not every illustrated scene, and the video was not rendered. The third-party skills in `.agents/` were not reviewed.
