import hashlib
import secrets
import sqlite3
import time
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel, StringConstraints

from app import db

COOKIE = "session"
SESSION_SECONDS = 7 * 24 * 60 * 60

# One of the settings recommended by OWASP.
SCRYPT = {"n": 2**14, "r": 8, "p": 5}

# After this many wrong passwords in a minute, an account's logins are refused.
MAX_FAILURES = 10
# User id -> times of recent wrong passwords. In memory, so a restart clears it.
failures: dict[int, list[float]] = {}

router = APIRouter(prefix="/api")

SessionToken = Annotated[str | None, Cookie(alias=COOKIE)]
Username = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, pattern=r"^\s*[A-Za-z0-9_.-]{3,32}\s*$"
    ),
]
# New passwords only, so a login is never refused for its format.
NewPassword = Annotated[str, StringConstraints(min_length=8, max_length=128)]


class Credentials(BaseModel):
    username: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True)]
    password: Annotated[str, StringConstraints(max_length=128)]


class NewAccount(BaseModel):
    username: Username
    password: NewPassword


class PasswordChange(BaseModel):
    current: Annotated[str, StringConstraints(max_length=128)]
    new: NewPassword


class User(BaseModel):
    username: str
    isAdmin: bool


class SessionUser(User):
    id: int


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}${hashlib.scrypt(password.encode(), salt=salt, **SCRYPT).hex()}"


def matches(password: str, password_hash: str) -> bool:
    salt, _, expected = password_hash.partition("$")
    actual = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), **SCRYPT)
    return secrets.compare_digest(actual.hex(), expected)


def hash_token(token: str) -> str:
    # Only the hash is stored, so a copy of the database cannot be used to log in.
    return hashlib.sha256(token.encode()).hexdigest()


def check_password(user: sqlite3.Row, password: str) -> bool:
    now = time.monotonic()
    recent = [at for at in failures.get(user["id"], []) if at > now - 60]
    if len(recent) >= MAX_FAILURES:
        raise HTTPException(429, "Too many wrong passwords. Try again in a minute.")
    if matches(password, user["password_hash"]):
        failures.pop(user["id"], None)
        return True
    failures[user["id"]] = [*recent, now]
    return False


def create_account(account: NewAccount, is_admin: bool = False) -> int:
    try:
        return db.create_user(
            account.username, hash_password(account.password), is_admin
        )
    except sqlite3.IntegrityError as error:
        raise HTTPException(409, "That username is taken.") from error


def start_session(user_id: int, response: Response) -> None:
    token = secrets.token_urlsafe()
    now = int(time.time())
    db.create_session(hash_token(token), user_id, now, now + SESSION_SECONDS)
    response.set_cookie(
        COOKIE, token, max_age=SESSION_SECONDS, httponly=True, samesite="lax"
    )


def current_user(token: SessionToken = None) -> SessionUser:
    user = token and db.find_session_user(hash_token(token), int(time.time()))
    if not user:
        raise HTTPException(401, "Not logged in")
    return SessionUser(
        id=user["id"], username=user["username"], isAdmin=user["is_admin"]
    )


CurrentUser = Annotated[SessionUser, Depends(current_user)]


@router.post("/register", status_code=201)
def register(account: NewAccount, response: Response) -> User:
    start_session(create_account(account), response)
    return User(username=account.username, isAdmin=False)


@router.post("/login")
def login(credentials: Credentials, response: Response) -> User:
    user = db.find_user(credentials.username)
    if not user or not check_password(user, credentials.password):
        raise HTTPException(401, "Incorrect username or password.")
    start_session(user["id"], response)
    return User(username=user["username"], isAdmin=user["is_admin"])


@router.post("/logout", status_code=204)
def logout(response: Response, token: SessionToken = None) -> None:
    if token:
        db.delete_session(hash_token(token))
    response.delete_cookie(COOKIE)


@router.get("/me")
def me(user: CurrentUser) -> User:
    return User(username=user.username, isAdmin=user.isAdmin)


@router.put("/me/password", status_code=204)
def change_password(
    change: PasswordChange, user: CurrentUser, response: Response
) -> None:
    if not check_password(db.find_user(user.username), change.current):
        # Not a 401, as the user is still logged in.
        raise HTTPException(403, "The current password is wrong.")
    db.set_password(user.id, hash_password(change.new))
    # Every session has ended, so start a new one here.
    start_session(user.id, response)
