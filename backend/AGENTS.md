# Backend

A FastAPI app managed with uv (Python 3.14). It serves the API under `/api` and the frontend's static export (`frontend/out`) at `/`.

- `app/main.py` - the app and its routes. It only answers to `localhost` and `127.0.0.1`, so tests need `base_url="http://localhost"`. The static mount must stay last, as it matches every path.
- `app/auth.py` - accounts, passwords, and sessions. Give a route a `CurrentUser` parameter to require login.
- `app/users.py` - user management. Every route needs an admin.
- `app/access.py` - roles on a board. Give a route under `/api/boards/{board_id}` a `VisibleBoard`, `EditableBoard`, or `OwnedBoard` parameter, and add it to `ROUTES` in `tests/test_boards.py`.
- `app/boards.py` - listing, creating, and sharing boards, plus comments and activity.
- `app/board.py` - the board models, validation rules, content routes, and `describe_changes` for the activity log. Use its `Title` type for any title, as it rejects blank ones. New card fields need a default, as saved cards do not have them.
- `app/chat.py` - the chat route: the AI's instructions, reply format, and board operations.
- `app/db.py` - all SQL. See `docs/DATABASE.md`. Change the tables only by adding to `MIGRATIONS`. Run outside Docker, the database is `data/pm.db` in the project root.
- `app/ai.py` - the OpenRouter client. `OPENROUTER_PROVIDER` optionally limits it to one host of the model. Failures, including missing settings, raise `AIError`. Its message is safe to show to the user; its `detail` is for the log, where the chat route writes it. Never put the API key in either.
- `app/demo.py`, `app/demo_board.json` - the account and board a new database starts with.
- `tests/` - pytest tests, each with its own temporary database.

Run the API without Docker from `backend/` with `uv run --env-file ../.env uvicorn app.main:app --reload`. Stop the container first, as both use port 8000.

Run the tests from `backend/` with `uv run pytest --cov`, which fails below 90% coverage. The `logged_in` fixture is the demo admin, who owns board 1, and `sign_up` creates other users. The test for `/` needs the frontend built first: `npm run build` in `frontend/`.

Check the code with `uv run ruff check`.

Tests that call the real AI are left out by default. Run them with `uv run --env-file ../.env pytest -m live`.
