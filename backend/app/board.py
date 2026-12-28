"""What a board holds, the rules it must follow, and the routes to load and save it."""

import hashlib
from datetime import date
from typing import Annotated, Literal, Self

from fastapi import APIRouter, Header, HTTPException, Response
from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

from app import db
from app.access import EditableBoard, VisibleBoard

DEFAULT_COLUMNS = {
    "col-backlog": "Backlog",
    "col-discovery": "Discovery",
    "col-progress": "In Progress",
    "col-review": "Review",
    "col-done": "Done",
}
COLUMN_IDS = list(DEFAULT_COLUMNS)
DONE = "col-done"

# The whole board is sent to the AI with every message, so it cannot grow forever.
MAX_BOARD_CHARACTERS = 500_000

# Not blank. Spaces around it are removed, as the website does.
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Priority = Literal["low", "medium", "high"]


class ChecklistItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: Title
    done: bool


class Card(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    title: Title
    details: str
    # These have defaults because cards saved by older versions do not have them.
    priority: Priority | None = None
    dueDate: date | None = None
    # A username.
    assignee: str | None = None
    labels: list[Title] = []
    checklist: list[ChecklistItem] = []


class Column(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    title: Title
    cardIds: list[str]


class Board(BaseModel):
    model_config = ConfigDict(extra="forbid")

    columns: list[Column]
    cards: dict[str, Card]

    @model_validator(mode="after")
    def check_consistency(self) -> Self:
        if [column.id for column in self.columns] != COLUMN_IDS:
            raise ValueError("The columns cannot be added, removed, or reordered")
        if any(key != card.id for key, card in self.cards.items()):
            raise ValueError("Each card's key must match its id")
        placed = [card_id for column in self.columns for card_id in column.cardIds]
        if sorted(placed) != sorted(self.cards):
            raise ValueError("Every card must be in exactly one column")
        return self


def empty_board() -> Board:
    return Board(
        columns=[
            Column(id=column_id, title=title, cardIds=[])
            for column_id, title in DEFAULT_COLUMNS.items()
        ],
        cards={},
    )


def tag(data: str) -> str:
    """The ETag of a saved board. It changes whenever the board does."""
    return f'"{hashlib.sha256(data.encode()).hexdigest()}"'


def unknown_assignees(board: Board, board_id: int) -> set[str]:
    """The usernames that cards are assigned to, but who are not on the board."""
    members = {member["username"] for member in db.list_members(board_id)}
    return {card.assignee for card in board.cards.values() if card.assignee} - members


# What each field of a card is called in the activity log.
FIELD_NAMES = {
    "title": "title",
    "details": "details",
    "priority": "priority",
    "dueDate": "due date",
    "assignee": "assignee",
    "labels": "labels",
    "checklist": "checklist",
}


def describe_changes(before: Board, after: Board) -> list[str]:
    """What changed, for the activity log. Leaves out reordering within a column."""
    changes = [
        f'renamed the column "{old.title}" to "{new.title}"'
        for old, new in zip(before.columns, after.columns, strict=True)
        if old.title != new.title
    ]
    old_places = {card: column for column in before.columns for card in column.cardIds}
    new_places = {card: column for column in after.columns for card in column.cardIds}

    for card_id, old in before.cards.items():
        if card_id not in after.cards:
            changes.append(f'deleted "{old.title}"')

    for card_id, new in after.cards.items():
        column = new_places[card_id]
        old = before.cards.get(card_id)
        if old is None:
            changes.append(f'added "{new.title}" to {column.title}')
            continue
        if old_places[card_id].id != column.id:
            changes.append(
                f'moved "{new.title}" from {old_places[card_id].title}'
                f" to {column.title}"
            )
        fields = [
            name
            for field, name in FIELD_NAMES.items()
            if getattr(old, field) != getattr(new, field)
        ]
        if fields:
            changes.append(f'changed the {", ".join(fields)} of "{old.title}"')
    return changes


router = APIRouter(prefix="/api/boards/{board_id}/content")


@router.get("")
def get_board(access: VisibleBoard, response: Response) -> Board:
    data = db.read_board(access.board_id)
    response.headers["ETag"] = tag(data)
    return Board.model_validate_json(data)


@router.put("", status_code=204)
def put_board(
    board: Board,
    access: EditableBoard,
    response: Response,
    if_match: Annotated[str | None, Header()] = None,
) -> None:
    saved = db.read_board(access.board_id)
    data = board.model_dump_json()
    # The website sends the tag of the board it changed. If that is no longer the
    # saved one, as when someone else has saved, this would undo their change.
    if if_match is not None and if_match != tag(saved):
        raise HTTPException(409, "The board was changed somewhere else.")
    if len(data) > MAX_BOARD_CHARACTERS:
        raise HTTPException(413, "The board is too large.")
    if unknown_assignees(board, access.board_id):
        raise HTTPException(422, "Cards can only be assigned to the board's members.")
    changes = describe_changes(Board.model_validate_json(saved), board)
    if not db.write_board(access.board_id, data, saved, access.user.id, changes):
        raise HTTPException(409, "The board was changed somewhere else.")
    response.headers["ETag"] = tag(data)
