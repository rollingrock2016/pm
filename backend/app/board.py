from typing import Annotated, Self

from fastapi import APIRouter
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


def load_board(username: str) -> Board:
    return Board.model_validate_json(db.read_board(username))


router = APIRouter(prefix="/api/board")


@router.get("")
def get_board(username: CurrentUser) -> Board:
    return load_board(username)


@router.put("", status_code=204)
def put_board(board: Board, username: CurrentUser) -> None:
    db.write_board(username, board.model_dump_json())
