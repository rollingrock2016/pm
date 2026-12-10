# Backend

A FastAPI app managed with uv (Python 3.14). It serves the API under `/api` and the frontend's static export (`frontend/out`) at `/`.

- `app/main.py` - the app and its routes. The static mount must stay last, as it matches every path.
- `app/auth.py` - login, logout, and sessions (in memory). Give a route a `CurrentUser` parameter to require login.
- `tests/` - pytest tests.

Run the tests from `backend/` with `uv run pytest`. The test for `/` needs the frontend built first: `npm run build` in `frontend/`.
