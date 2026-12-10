import secrets
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel

COOKIE = "session"

# Session token -> username. In memory, so a restart logs everyone out.
sessions: dict[str, str] = {}

router = APIRouter(prefix="/api")

SessionToken = Annotated[str | None, Cookie(alias=COOKIE)]


class Credentials(BaseModel):
    username: str
    password: str


class User(BaseModel):
    username: str


def current_user(token: SessionToken = None) -> str:
    if token not in sessions:
        raise HTTPException(401, "Not logged in")
    return sessions[token]


CurrentUser = Annotated[str, Depends(current_user)]


@router.post("/login")
def login(credentials: Credentials, response: Response) -> User:
    if (credentials.username, credentials.password) != ("user", "password"):
        raise HTTPException(401, "Invalid username or password")
    token = secrets.token_urlsafe()
    sessions[token] = credentials.username
    response.set_cookie(COOKIE, token, httponly=True, samesite="lax")
    return User(username=credentials.username)


@router.post("/logout", status_code=204)
def logout(response: Response, token: SessionToken = None) -> None:
    sessions.pop(token, None)
    response.delete_cookie(COOKIE)


@router.get("/me")
def me(username: CurrentUser) -> User:
    return User(username=username)
