import hashlib
from typing import Annotated, Self

from fastapi import APIRouter, Header, HTTPException, Response
from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

from app import db
from app.auth import CurrentUser

COLUMN_IDS = ["col-backlog", "col-discovery", "col-progress", "col-review", "col-done"]

# Not blank. Spaces around it are removed, as the website does.
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class Card(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    title: Title
    details: str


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


def tag(data: str) -> str:
    """The ETag of a saved board. It changes whenever the board does."""
    return f'"{hashlib.sha256(data.encode()).hexdigest()}"'


router = APIRouter(prefix="/api/board")


@router.get("")
def get_board(username: CurrentUser, response: Response) -> Board:
    data = db.read_board(username)
    response.headers["ETag"] = tag(data)
    return Board.model_validate_json(data)


@router.put("", status_code=204)
def put_board(
    board: Board,
    username: CurrentUser,
    response: Response,
    if_match: Annotated[str | None, Header()] = None,
) -> None:
    saved = db.read_board(username)
    data = board.model_dump_json()
    # The website sends the tag of the board it changed. If that is no longer the
    # saved one, as when another tab has saved, this would undo the other change.
    is_outdated = if_match is not None and if_match != tag(saved)
    if is_outdated or not db.write_board(username, data, replaces=saved):
        raise HTTPException(409, "The board was changed somewhere else.")
    response.headers["ETag"] = tag(data)
