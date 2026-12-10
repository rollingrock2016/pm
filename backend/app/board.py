from typing import Self

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, model_validator

from app import db
from app.auth import CurrentUser

COLUMN_IDS = ["col-backlog", "col-discovery", "col-progress", "col-review", "col-done"]


class Card(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    title: str
    details: str


class Column(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    title: str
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


router = APIRouter(prefix="/api/board")


@router.get("")
def get_board(username: CurrentUser) -> Board:
    return Board.model_validate_json(db.read_board(username))


@router.put("", status_code=204)
def put_board(board: Board, username: CurrentUser) -> None:
    db.write_board(username, board.model_dump_json())
