# Frontend

A Next.js 16 (App Router) / React 19 / TypeScript / Tailwind 4 Kanban app. It is built as a static export (`out/`), which the backend serves. Everything it shows comes from the backend API.

## Layout

- `src/app/layout.tsx` - root layout, metadata, and fonts (Space Grotesk for display, Manrope for body). Fonts come from `next/font/google`, so builds need internet access.
- `src/app/page.tsx` - the only route; renders `App`.
- `src/app/globals.css` - Tailwind import and the color scheme as CSS variables. Use these variables rather than hardcoding colors.
- `src/lib/kanban.ts` - board types, and pure helpers. Every edit to a board is a `Change`: a function from one board to the next, made by `addCard`, `editCard`, `deleteCard`, `dropCard`, or `renameColumn`. It may be applied again to a newer board, so it must do nothing if its card is gone.
- `src/lib/api.ts` - calls to the backend. Failures throw, as an `ApiError` if the server replied; show them with `errorMessage`. A 401 also calls the `onSessionExpired` handler, which shows the login form.
- `src/lib/useBoard.ts` - loads the board, saves it after each change, and checks for other people's changes. Saves run one at a time. A 409 loads the newer board and applies the unsaved changes to it. Any other failure undoes them and reloads. `waitForSaves` resolves to whether the save worked; if not, `BoardPage` does not log out, follow a link, or send the chat message.
- `src/lib/useLoad.ts`, `src/lib/useSubmit.ts` - load data, or run a request, and keep track of its error.
- `src/lib/route.ts` - the current page, from the hash: `#/`, `#/boards/1`, `#/users`, or `#/account`. Navigate by setting `window.location.hash`.
- `src/lib/styles.ts` - class names shared by buttons, fields, and panels.
- `src/components/` - UI components, below.
- `src/test/` - Vitest setup and the board used in tests.
- `tests/` - Playwright end-to-end tests.

Imports use the `@/` alias for `src/`.

## Data model

`BoardData` is `{ columns: Column[], cards: Record<string, Card> }`. A column's `cardIds` sets which cards it holds and their order; the `cards` map holds the content: a title and details, plus a priority, due date, assignee, labels, and checklist that can be empty. There are five columns with fixed ids: `col-backlog`, `col-discovery`, `col-progress`, `col-review`, `col-done`.

## Components

- `App` - checks the session on load, and shows the login form or the current page.
- `TopBar` - links and logging out. On a board, it waits for saves first.
- `LoginForm`, `AccountPage`, `UsersPage` - accounts. `AccountFields` holds the inputs and their rules.
- `Dashboard` - the user's boards and tasks.
- `BoardPage` - one board: owns it through `useBoard`, plus the filter, chat, and windows. Makes the board `inert` while the AI works, or while it reloads after a failed save.
- `KanbanBoard` - the columns that match the filter, and the dnd-kit `DndContext`.
- `KanbanColumn` - a droppable column with a sortable card list, and the add form.
- `KanbanCard` - a sortable card with Edit and Remove buttons, or Open for viewers. The whole card is the drag handle; a drag starts after 6px of mouse movement, a 250ms touch, or Space. The arrow keys use `findArrowTarget`. Between columns, a card dropped on the lower half of another goes after it; a drop outside every column does nothing.
- `CardDialog` - every field of a card, and its `Comments`. It saves only the fields that changed, so it does not undo someone else's edit.
- `MembersDialog`, `ActivityDialog` - sharing, and what changed.
- `Dialog` - the window that these use. Render it outside the `DndContext`, or typing in it could start a drag.
- `EditableTitle` - a board or column title. `onRename` fires when the user leaves the field or presses Enter.
- `ChatSidebar` - the AI chat. Always mounted, and hidden when closed, so the conversation is kept.
- `KanbanCardPreview` - the card shown under the pointer while dragging.
- `PageMessage`, `ErrorText` - messages.

Test ids are `column-<columnId>` and `card-<cardId>`, so card `card-1` is `card-card-1`.

## Commands

- `npm run dev` - dev server on port 3000, for this machine only. It forwards `/api` to the backend on port 8000 (see `next.config.ts`), which must be started separately, as in `README.md`
- `npm run build` - static export to `out/`
- `npm run lint` - ESLint
- `npm run test:unit` - Vitest; tests sit next to the source
- `npm run test:coverage` - Vitest, failing below 80% line coverage
- `npm run test:e2e` - Playwright (Chromium); builds the image and runs it in a throwaway `pm-e2e` container on port 8001, so Docker must be running. Import `test` from `tests/helpers.ts`, which gives each test its own account and board, as they run in parallel
- `npm run test:all` - unit and end-to-end

TypeScript and ESLint are held at 6.0 and 9, the newest that `eslint-config-next` supports.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
