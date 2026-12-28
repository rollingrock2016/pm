"""Who can do what to a board. Give a route one of these to protect it."""

from dataclasses import dataclass
from typing import Annotated, Literal

from fastapi import Depends, HTTPException

from app import db
from app.auth import CurrentUser, SessionUser

Role = Literal["owner", "editor", "viewer"]


@dataclass
class Access:
    board_id: int
    name: str
    role: Role
    user: SessionUser


def visible_board(board_id: int, user: CurrentUser) -> Access:
    membership = db.find_membership(board_id, user.id)
    # The same answer whether or not it exists, so ids reveal nothing.
    if not membership:
        raise HTTPException(404, "This board does not exist, or is not shared with you.")
    return Access(board_id, membership["name"], membership["role"], user)


VisibleBoard = Annotated[Access, Depends(visible_board)]


def editable_board(access: VisibleBoard) -> Access:
    if access.role == "viewer":
        raise HTTPException(403, "You can view this board, but not change it.")
    return access


def owned_board(access: VisibleBoard) -> Access:
    if access.role != "owner":
        raise HTTPException(403, "Only the board's owner can do this.")
    return access


EditableBoard = Annotated[Access, Depends(editable_board)]
OwnedBoard = Annotated[Access, Depends(owned_board)]
