# Code review

Reviewed on 2026-12-20, at commit `b8e7d43` plus the uncommitted files in the working tree. Checked again on 2026-12-26, at commit `bad2cd9`: A1 and A2 were fixed and A9 had changed. A3 to A8 have been fixed since. Everything else is still open.

## Summary

The code is in good shape: small, clearly divided, well tested, and close to its documentation. Login is enforced on the server, SQL is parameterised, the API key stays out of Git and the image, and a bad AI reply cannot corrupt the board.

No critical problems were found. The two high-priority bugs, a wrong drop position (A1) and an edit form that undid the AI's changes (A2), are fixed and have tests.

Failed saves that were not reported (A3), and AI failures that left no trace in the logs (A6), are fixed too, as is dragging by touch and keyboard (A4, A5), blank titles from the AI (A7), and the development server (A8). Of the medium-priority actions, only the duplicated and generated files (A9) are left.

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
| A9 | Medium | Remove the duplicated skills and generated media from the repository | S |
| A10 | Low | Make the chat's read and save of the board one transaction | S |
| A11 | Low | Make the start and stop scripts more reliable | S |
| A12 | Low | Update dependencies | S |
| A13 | Low | Correct outdated documentation | S |
| A14 | Low | Add the missing tests, and run them in CI | M |
| A15 | Low | Small cleanups | S |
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

**Where:** `remotion/`, `.agents/`, `.claude/skills/`

This action first asked what to commit from the untracked files. Commit `bad2cd9` has since committed and pushed them all.

- **Duplicated skills:** `.agents/skills` and `.claude/skills` each hold the same 255 files, 510 in total. Much is also repeated within each: only 119 of the 255 are distinct. The links to `C:\Users` paths noted earlier are gone, as the files are now real copies.
- **Large media:** `remotion/public` is 23 MB of video and audio that the capture scripts can regenerate. It is now in the Git history, so deleting it only stops it growing.
- **Not part of the app:** nothing in AGENTS.md or ARCHITECTURE.md mentions `remotion/`.
- **Outdated video:** the scenes and [TUTORIAL_SCRIPT.md](TUTORIAL_SCRIPT.md) still name the withdrawn model, `meta/muse-ember-1.1:free`, and give old test counts.

No OpenRouter key was found in the tracked files.

**Fix:** Stop tracking `.agents/` and `.claude/skills/`, ignore them, and restore them from `skills-lock.json`. Either accept the media as it is, or ignore `public/clips` and `public/voice` from now on. Rewriting the pushed history to remove it is not worth the disruption. Mention `remotion/` in ARCHITECTURE.md, and update the model name and test counts before publishing the video.

## Low priority

### A10. The chat can overwrite a save made at the same moment

**Where:** [chat.py:151-160](../backend/app/chat.py#L151-L160)

The board is loaded and saved over two connections. A save from another tab in between is lost, which was confirmed by forcing one there. The gap is only milliseconds, so this is unlikely. Do both in one `BEGIN IMMEDIATE` transaction. The wider "last save wins" limit between tabs is documented and reasonable for the MVP.

### A11. Start and stop scripts

**Where:** [scripts/](../scripts)

- "Running at" is printed as soon as the container is created, even if the app then crashes. Wait for `/api/health`, as the browser tests do.
- The old container is removed before the new one starts, so a missing `.env` leaves no app at all. Check for `.env` first.
- The stop scripts fail if the app is not running. `docker rm -f pm` would replace both commands, though it skips the graceful shutdown.

### A12. Dependencies

- `npm audit` reports one moderate issue in `frontend`, in `semver`, which only the development tools use. `npm audit fix` resolves it.
- It reports five moderate issues in `remotion`, through `@remotion/cli`. The suggested fix is a breaking change.
- `next` and `eslint-config-next` are at 16.5.1, with 16.5.3 available. Playwright, jsdom, the Vite React plugin, and some type packages also have minor updates.
- Holding TypeScript at 6.0 and ESLint at 9 is deliberate and documented.

### A13. Documentation

- [AGENTS.md](../AGENTS.md) names `openai/gpt-oss-120b`, and the override in [CLAUDE.md](../CLAUDE.md) names `meta/muse-ember-1.1:free`, which was withdrawn. The app uses `nvidia/nemotron-3.5-super-vl:free`. In AGENTS.md, say that the model comes from `OPENROUTER_MODEL` in `.env`, and drop the override.
- Its "Starting Point" section still calls the frontend a frontend-only demo.
- [frontend/AGENTS.md:3](../frontend/AGENTS.md#L3) also says "demo", and refers to how it "will be connected to the backend".
- There is no README in the project root, and no `.env.example`. A short README with the start command, and a three-line example file, would cover both.
- The test counts in ARCHITECTURE.md are from the end of Part 10. There are now 76 website unit tests and 34 browser tests.

### A14. Tests and CI

- No unit test covers dragging: `handleDragEnd` is the main uncovered code in `KanbanBoard.tsx`. Browser tests now check the final position after a move between columns. Reordering within a column is checked by touch and keyboard, but not with the mouse.
- There is no CI. A single GitHub Actions workflow could run lint, the type check, and the three offline test suites.
- Python has no linter. Ruff would match ESLint on the website.

### A15. Small cleanups

- A card added without details is saved with the text "No details yet." ([KanbanBoard.tsx:158](../frontend/src/components/KanbanBoard.tsx#L158)). It then appears in the edit form and is sent to the AI. Save an empty string, and show the placeholder only on screen.
- A column with one card says "1 cards" ([KanbanColumn.tsx:51](../frontend/src/components/KanbanColumn.tsx#L51)).
- The column title field has no visible focus style ([KanbanColumn.tsx:63](../frontend/src/components/KanbanColumn.tsx#L63)).
- The gray `#888888` on white has a contrast of about 3.5:1, below the 4.5:1 accessibility guideline for small text. It is a project color, so this is a design decision.
- `moveCard` has checks that can never be true ([kanban.ts:45-47](../frontend/src/lib/kanban.ts#L45-L47), [82-85](../frontend/src/lib/kanban.ts#L82-L85)), and its same-column and cross-column branches could be merged.
- `chat.load_board` and `board.get_board` contain the same line. Share one function.
- The five SVG files in `frontend/public` are unused Next.js defaults. Delete them.
- `test` and `test:unit` in `package.json` are the same command.

### A16. Before anyone else uses it

These are acceptable now, because the app is limited to this computer and has one hardcoded login. They become necessary if either changes:

- Store hashed passwords, and limit login attempts.
- Expire sessions. Each login adds one that stays until logout or a restart.
- Set the `Secure` flag on the cookie, and serve over HTTPS.
- Limit the size of boards, messages, and chat history. A 20 MB card was accepted, and would be sent to the AI with every message.
- Run the container as a non-root user.
- Check the `Host` header. The server answers to any host name, so a malicious website could use DNS rebinding to reach it and log in with the known password. `TrustedHostMiddleware` is a one-line fix, and worth adding now.

## What works well

- **AI safety by design:** the AI can only send three kinds of operation, checked against a strict schema, and either all or none apply.
- **Server-side rules:** one validator protects the board, whoever sends it.
- **Ordered saves:** the save queue is short and prevents saves arriving out of order.
- **Tests that matter:** invalid boards, user isolation, rollback, and malformed AI replies are all covered, and browser tests never touch real data.
- **Secrets:** `.env` is ignored by Git and Docker, and no OpenRouter key appears in the Git history.
- **Documentation:** ARCHITECTURE.md explains decisions and admits most limits.

## How this was checked

Results are from 2026-12-26.

| Check | Result |
| --- | --- |
| Server tests | 99 of 99 passed |
| Website unit tests | 76 of 76 passed, covering 93% of lines |
| Browser tests | 34 of 34 passed, in the container |
| ESLint and type check, `frontend` and `remotion` | Clean |
| Live AI tests | 6 of 6 passed, after the A7 fix |

In the first review, all the app's source, tests, scripts, and configuration were read. Problems described as confirmed or reproduced were triggered then, against a separate server with a temporary database and a fake AI. A11 comes from reading the scripts, not from running them. The second check read the code behind each open action and found it unchanged, but did not reproduce the problems again.

In `remotion/`, the capture scripts, narration, and main logic were read, but not every illustrated scene, and the video was not rendered. The third-party skills in `.agents/` were not reviewed.
