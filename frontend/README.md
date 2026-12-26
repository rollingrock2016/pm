# Kanban Studio

## Run

Start the API first. In `backend/`, with the app's container stopped, as both use port 8000:

```bash
uv run --env-file ../.env uvicorn app.main:app --reload
```

Then, in `frontend/`:

```bash
npm install
npm run dev
```

Open http://localhost:3000. The board is saved in `data/pm.db`, separately from the container's.

## Tests

```bash
npm run test:unit
npm run test:e2e  # needs Docker
```
