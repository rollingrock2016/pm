from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.staticfiles import StaticFiles

from app import auth, board, boards, chat, db, demo, users

FRONTEND_DIR = Path(__file__).parents[2] / "frontend" / "out"


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.migrate()
    demo.create()
    yield


app = FastAPI(title="Kanban Studio", lifespan=lifespan)
# Otherwise a malicious website could point its own domain at this machine, and use
# the app through the browser of anyone running it.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(boards.router)
app.include_router(board.router)
app.include_router(chat.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}


# Mounted last so it doesn't shadow the API routes. check_dir is off so the API
# can run and be tested without building the frontend.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True, check_dir=False))
