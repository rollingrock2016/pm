# Frontend

A Next.js 16 (App Router) / React 19 / TypeScript / Tailwind 4 Kanban app. It is built as a static export (`out/`), which the backend serves. Login, the board, and AI chat use the backend API.

## Layout

- `src/app/layout.tsx` - root layout, metadata, and fonts (Space Grotesk for display, Manrope for body). Fonts come from `next/font/google`, so builds need internet access.
- `src/app/page.tsx` - the only route; renders `App`.
- `src/app/globals.css` - Tailwind import and the color scheme as CSS variables. Use these variables rather than hardcoding colors.
- `src/lib/kanban.ts` - board types and pure helpers (`moveCard`, `findArrowTarget`, `createId`).
- `src/lib/api.ts` - calls to the backend. A 401 resolves to null (or false for `saveBoard`); other failures throw, as an `ApiError` if the server replied. It keeps the saved board's `ETag`, and sends it with each save, so the server can refuse one based on an outdated board.
- `src/lib/useBoard.ts` - loads the board, and saves the whole board after each change. Saves run one at a time. A failed save reloads the saved board, ignoring changes meanwhile. `waitForSaves` resolves to whether the save worked; if not, `KanbanBoard` does not log out or send the chat message.
- `src/components/` - UI components, below.
- `src/test/` - Vitest setup and the board used in tests.
- `tests/` - Playwright end-to-end tests.

Imports use the `@/` alias for `src/`.

## Data model

`BoardData` is `{ columns: Column[], cards: Record<string, Card> }`. A column's `cardIds` sets which cards it holds and their order; the `cards` map holds the content. There are five columns with fixed ids: `col-backlog`, `col-discovery`, `col-progress`, `col-review`, `col-done`.

## Components

- `App` - checks the session on load and shows the login form or the board.
- `LoginForm` - username and password form.
- `KanbanBoard` - owns the board through `useBoard`, plus the handlers and the dnd-kit `DndContext`.
- `KanbanColumn` - a droppable column with an inline-editable title, a sortable card list, and the add form. `onRename` fires when the user leaves the field or presses Enter.
- `KanbanCard` - a sortable card with Edit and Remove buttons. The whole card is the drag handle; a drag starts after 6px of mouse movement, a 250ms touch, or Space, and is disabled while editing. The arrow keys use `findArrowTarget`. The edit form closes if the card changes while it is open, such as by the AI. Between columns, a card dropped on the lower half of another goes after it; a drop outside every column does nothing.
- `KanbanCardPreview` - the card shown under the pointer while dragging.
- `ChatSidebar` - the AI chat. Always mounted, and hidden when closed, so the conversation is kept. `KanbanBoard` sends the messages, and makes the board `inert` while waiting, or while it reloads after a failed save.
- `CardForm` - the title and details form, used to add and edit cards.
- `NewCardForm` - the "Add a card" button, which expands into a `CardForm`.
- `PageMessage` - a full-page loading or error message.

Test ids are `column-<columnId>` and `card-<cardId>`, so card `card-1` is `card-card-1`.

## Commands

- `npm run dev` - dev server on port 3000, for this machine only. It forwards `/api` to the backend on port 8000 (see `next.config.ts`), which must be started separately, as in `README.md`
- `npm run build` - static export to `out/`
- `npm run lint` - ESLint
- `npm run test:unit` - Vitest; tests sit next to the source
- `npm run test:coverage` - Vitest, failing below 80% line coverage
- `npm run test:e2e` - Playwright (Chromium); builds the image and runs it in a throwaway `pm-e2e` container on port 8001, so Docker must be running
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
