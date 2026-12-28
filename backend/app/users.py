"""User management, for admins only."""

import sqlite3
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app import db
from app.auth import (
    CurrentUser,
    NewAccount,
    NewPassword,
    SessionUser,
    User,
    create_account,
    hash_password,
)


def current_admin(user: CurrentUser) -> SessionUser:
    if not user.isAdmin:
        raise HTTPException(403, "Only an admin can do this.")
    return user


Admin = Annotated[SessionUser, Depends(current_admin)]

router = APIRouter(prefix="/api/users", dependencies=[Depends(current_admin)])


class UserSummary(User):
    # How many boards the user owns.
    boardCount: int


class NewUser(NewAccount):
    isAdmin: bool = False


class UserUpdate(BaseModel):
    isAdmin: bool | None = None
    password: NewPassword | None = None


def other_user(username: str, admin: Admin) -> sqlite3.Row:
    """Admins cannot change themselves here, so there is always at least one."""
    if username == admin.username:
        raise HTTPException(409, "You cannot do this to your own account.")
    user = db.find_user(username)
    if not user:
        raise HTTPException(404, "There is no user with that name.")
    return user


OtherUser = Annotated[sqlite3.Row, Depends(other_user)]


@router.get("")
def list_users() -> list[UserSummary]:
    return [
        UserSummary(
            username=user["username"],
            isAdmin=user["is_admin"],
            boardCount=user["board_count"],
        )
        for user in db.list_users()
    ]


@router.post("", status_code=201)
def create_user(user: NewUser) -> UserSummary:
    create_account(user, user.isAdmin)
    return UserSummary(username=user.username, isAdmin=user.isAdmin, boardCount=0)


@router.patch("/{username}", status_code=204)
def update_user(user: OtherUser, update: UserUpdate) -> None:
    if update.isAdmin is not None:
        db.set_admin(user["id"], update.isAdmin)
    if update.password is not None:
        db.set_password(user["id"], hash_password(update.password))


@router.delete("/{username}", status_code=204)
def delete_user(user: OtherUser) -> None:
    db.delete_user(user["id"])
