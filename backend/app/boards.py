"""Listing, creating, and sharing boards, and the comments and activity on them."""

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints

from app import db
from app.access import EditableBoard, OwnedBoard, Role, VisibleBoard
from app.auth import CurrentUser
from app.board import DONE, Board, Card, empty_board

ACTIVITY_LIMIT = 50


class BoardName(BaseModel):
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
    ]


class BoardSummary(BaseModel):
    id: int
    name: str
    role: Role
    owner: str
    updatedAt: str
    cardCount: int
    doneCount: int
    # Of cards not done. The website finds the overdue ones, as it knows the
    # user's time zone.
    dueDates: list[date]


class Member(BaseModel):
    username: str
    role: Role


class BoardDetails(BaseModel):
    id: int
    name: str
    role: Role
    members: list[Member]


class NewRole(BaseModel):
    role: Literal["editor", "viewer"]


class Task(BaseModel):
    boardId: int
    boardName: str
    columnTitle: str
    card: Card


class NewComment(BaseModel):
    body: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)
    ]


class Comment(BaseModel):
    id: int
    # Null if the account has been deleted.
    username: str | None
    body: str
    createdAt: str


class Activity(BaseModel):
    id: int
    # Null if the account has been deleted.
    username: str | None
    byAi: bool
    text: str
    createdAt: str


router = APIRouter(prefix="/api")


def open_cards(board: Board) -> list[tuple[str, Card]]:
    """Each card that is not done, with its column's title."""
    return [
        (column.title, board.cards[card_id])
        for column in board.columns
        if column.id != DONE
        for card_id in column.cardIds
    ]


@router.get("/boards")
def list_boards(user: CurrentUser) -> list[BoardSummary]:
    summaries = []
    for row in db.list_boards(user.id):
        board = Board.model_validate_json(row["data"])
        unfinished = open_cards(board)
        summaries.append(
            BoardSummary(
                id=row["id"],
                name=row["name"],
                role=row["role"],
                owner=row["owner"],
                updatedAt=row["updated_at"],
                cardCount=len(board.cards),
                doneCount=len(board.cards) - len(unfinished),
                dueDates=[card.dueDate for _, card in unfinished if card.dueDate],
            )
        )
    return summaries


@router.get("/tasks")
def list_tasks(user: CurrentUser) -> list[Task]:
    """The user's unfinished cards on every board, those due soonest first."""
    tasks = [
        Task(
            boardId=row["id"], boardName=row["name"], columnTitle=column_title, card=card
        )
        for row in db.list_boards(user.id)
        for column_title, card in open_cards(Board.model_validate_json(row["data"]))
        if card.assignee == user.username
    ]
    return sorted(tasks, key=lambda task: task.card.dueDate or date.max)


@router.post("/boards", status_code=201)
def create_board(board: BoardName, user: CurrentUser) -> BoardDetails:
    board_id = db.create_board(user.id, board.name, empty_board().model_dump_json())
    return BoardDetails(
        id=board_id,
        name=board.name,
        role="owner",
        members=[Member(username=user.username, role="owner")],
    )


@router.get("/boards/{board_id}")
def get_board(access: VisibleBoard) -> BoardDetails:
    return BoardDetails(
        id=access.board_id,
        name=access.name,
        role=access.role,
        members=[Member(**member) for member in db.list_members(access.board_id)],
    )


@router.patch("/boards/{board_id}", status_code=204)
def rename_board(board: BoardName, access: OwnedBoard) -> None:
    db.rename_board(access.board_id, board.name)


@router.delete("/boards/{board_id}", status_code=204)
def delete_board(access: OwnedBoard) -> None:
    db.delete_board(access.board_id)


@router.put("/boards/{board_id}/members/{username}", status_code=204)
def set_member(username: str, new: NewRole, access: OwnedBoard) -> None:
    if username == access.user.username:
        raise HTTPException(409, "You are the owner of this board.")
    user = db.find_user(username)
    if not user:
        raise HTTPException(404, "There is no user with that name.")
    db.set_member(access.board_id, user["id"], new.role)


@router.delete("/boards/{board_id}/members/{username}", status_code=204)
def remove_member(username: str, access: VisibleBoard) -> None:
    """The owner can remove anyone else, and anyone else can leave."""
    is_self = username == access.user.username
    if access.role == "owner" and is_self:
        raise HTTPException(409, "The owner cannot leave. Delete the board instead.")
    if access.role != "owner" and not is_self:
        raise HTTPException(403, "Only the board's owner can do this.")
    user = db.find_user(username)
    if not user or not db.find_membership(access.board_id, user["id"]):
        raise HTTPException(404, "That user is not on this board.")
    db.remove_member(access.board_id, user["id"])


@router.get("/boards/{board_id}/activity")
def list_activity(access: VisibleBoard) -> list[Activity]:
    return [
        Activity(
            id=row["id"],
            username=row["username"],
            byAi=row["by_ai"],
            text=row["text"],
            createdAt=row["created_at"],
        )
        for row in db.list_activity(access.board_id, ACTIVITY_LIMIT)
    ]


@router.get("/boards/{board_id}/cards/{card_id}/comments")
def list_comments(card_id: str, access: VisibleBoard) -> list[Comment]:
    return [
        Comment(
            id=row["id"],
            username=row["username"],
            body=row["body"],
            createdAt=row["created_at"],
        )
        for row in db.list_comments(access.board_id, card_id)
    ]


@router.post("/boards/{board_id}/cards/{card_id}/comments", status_code=204)
def create_comment(card_id: str, comment: NewComment, access: EditableBoard) -> None:
    board = Board.model_validate_json(db.read_board(access.board_id))
    if card_id not in board.cards:
        raise HTTPException(404, "That card no longer exists.")
    db.create_comment(access.board_id, card_id, access.user.id, comment.body)


@router.delete("/boards/{board_id}/comments/{comment_id}", status_code=204)
def delete_comment(comment_id: int, access: EditableBoard) -> None:
    """The owner can delete any comment, and editors only their own."""
    author_id = None if access.role == "owner" else access.user.id
    if not db.delete_comment(access.board_id, comment_id, author_id):
        raise HTTPException(404, "There is no such comment of yours.")
