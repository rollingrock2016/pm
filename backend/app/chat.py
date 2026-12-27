import logging
import uuid
from typing import Literal

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app import ai, db
from app.auth import CurrentUser
from app.board import COLUMN_IDS, Board, Card, Title, tag

logger = logging.getLogger(__name__)

PROMPT = """\
You are a helpful assistant in a Kanban board app. Answer the user's questions \
about their board, and change it when they ask you to.

You can create, edit, and move cards, by listing operations. You cannot delete \
cards, rename columns, or reorder cards within a column. If asked to, say you \
can't, and list no operation in its place.

- Only list operations the user asked for. Otherwise, leave the list empty.
- Only use card and column ids that are on the board below.
- In edit_card, use null for a title or details that should not change.
- Moved and created cards go to the end of their column.
- In your reply, be brief, and refer to cards and columns by title, not id.

The board as it is now:
"""

ColumnId = Literal[*COLUMN_IDS]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CreateCard(Strict):
    type: Literal["create_card"]
    column_id: ColumnId
    title: Title
    details: str


class EditCard(Strict):
    type: Literal["edit_card"]
    card_id: str
    title: Title | None
    details: str | None


class MoveCard(Strict):
    type: Literal["move_card"]
    card_id: str
    # Called just column_id, the AI sometimes gave the column the card was in.
    to_column_id: ColumnId


Operation = CreateCard | EditCard | MoveCard


class AIReply(Strict):
    reply: str
    operations: list[Operation]


RESPONSE_FORMAT = {
    "type": "json_schema",
    "json_schema": {
        "name": "board_reply",
        "strict": True,
        "schema": AIReply.model_json_schema(),
    },
}


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)
    history: list[Message] = []


class ChatResponse(BaseModel):
    reply: str
    # The new board, or null if it did not change.
    board: Board | None


def ask_ai(board: Board, request: ChatRequest) -> AIReply:
    messages = [
        {"role": "system", "content": PROMPT + board.model_dump_json()},
        *(message.model_dump() for message in request.history),
        {"role": "user", "content": request.message},
    ]
    try:
        return AIReply.model_validate_json(ai.complete(messages, RESPONSE_FORMAT))
    except ValidationError as error:
        raise ai.AIError(
            "The AI gave an invalid reply. Please try again.", str(error)
        ) from error


def apply(operation: Operation, board: Board) -> None:
    if isinstance(operation, CreateCard):
        card_id = f"card-{uuid.uuid4().hex}"
        board.cards[card_id] = Card(
            id=card_id, title=operation.title, details=operation.details
        )
    else:
        card_id = operation.card_id
        if card_id not in board.cards:
            raise ai.AIError(
                "The AI tried to change a card that doesn't exist, so nothing was"
                " changed. Please try again.",
                card_id,
            )

    if isinstance(operation, EditCard):
        card = board.cards[card_id]
        if operation.title is not None:
            card.title = operation.title
        if operation.details is not None:
            card.details = operation.details
        return

    column_id = (
        operation.to_column_id
        if isinstance(operation, MoveCard)
        else operation.column_id
    )
    target = next(c for c in board.columns if c.id == column_id)
    # Already there. Moving it to the end would be a change nobody asked for.
    if card_id in target.cardIds:
        return
    for column in board.columns:
        if card_id in column.cardIds:
            column.cardIds.remove(card_id)
    target.cardIds.append(card_id)


router = APIRouter(prefix="/api/chat")


@router.post("")
def chat(
    request: ChatRequest, username: CurrentUser, response: Response
) -> ChatResponse:
    try:
        board = Board.model_validate_json(db.read_board(username))
        answer = ask_ai(board, request)
        if not answer.operations:
            return ChatResponse(reply=answer.reply, board=None)

        # Loaded again, as it may have changed while the AI was replying.
        saved = db.read_board(username)
        board = Board.model_validate_json(saved)
        before = board.model_copy(deep=True)
        for operation in answer.operations:
            apply(operation, board)
        # The AI can say it moved a card, but name the column it was already in.
        if board == before:
            raise ai.AIError(
                "The AI tried to make a change, but nothing on the board changed."
                " Please try again.",
                answer.model_dump_json(),
            )

        # Saved only once every operation has worked.
        data = board.model_dump_json()
        if not db.write_board(username, data, replaces=saved):
            raise ai.AIError(
                "The board was changed at the same moment, so the AI's change was not"
                " saved. Please try again.",
            )
    except ai.AIError as error:
        # %r keeps the detail on one line.
        logger.warning("AI chat failed: %s %r", error, error.detail[:1000])
        raise HTTPException(502, str(error)) from error

    response.headers["ETag"] = tag(data)
    return ChatResponse(reply=answer.reply, board=board)
