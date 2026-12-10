from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app import auth

FRONTEND_DIR = Path(__file__).parents[2] / "frontend" / "out"

app = FastAPI(title="Project Management MVP")
app.include_router(auth.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}


# Mounted last so it doesn't shadow the API routes. check_dir is off so the API
# can run and be tested without building the frontend.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True, check_dir=False))
