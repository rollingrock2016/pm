from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app import auth, board, chat, db

FRONTEND_DIR = Path(__file__).parents[2] / "frontend" / "out"


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init()
    yield


app = FastAPI(title="Project Management MVP", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(board.router)
app.include_router(chat.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}


# Mounted last so it doesn't shadow the API routes. check_dir is off so the API
# can run and be tested without building the frontend.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True, check_dir=False))
