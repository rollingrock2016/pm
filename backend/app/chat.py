import logging
import uuid
from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app import ai, db
from app.access import EditableBoard, editable_board, visible_board
from app.board import (
    COLUMN_IDS,
    Board,
    Card,
    Priority,
    Title,
    describe_changes,
    tag,
    unknown_assignees,
)

logger = logging.getLogger(__name__)

PROMPT = """\
You are a helpful assistant in a Kanban board app. Answer the user's questions \
about their board, and change it when they ask you to.

You can create, edit, and move cards, by listing operations. You cannot delete \
cards, rename columns, reorder cards within a column, or change checklists. If \
asked to, say you can't, and list no operation in its place.

- Only list operations the user asked for. Otherwise, leave the list empty.
- Only use card and column ids that are on the board below.
- In create_card, use null or an empty list for anything the user did not give.
- In edit_card, use null for anything that should not change. To remove a card's \
priority, due date, assignee, or labels, name it in clear, which is otherwise empty.
- Labels in edit_card replace all of the card's labels.
- Dates are written YYYY-MM-DD. Cards can only be assigned to the board's members.
- Moved and created cards go to the end of their column.
- In your reply, be brief, and refer to cards and columns by title, not id.
"""

ColumnId = Literal[*COLUMN_IDS]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CreateCard(Strict):
    type: Literal["create_card"]
    column_id: ColumnId
    title: Title
    details: str
    priority: Priority | None
    due_date: date | None
    assignee: str | None
    labels: list[Title]


class EditCard(Strict):
    type: Literal["edit_card"]
    card_id: str
    title: Title | None
    details: str | None
    priority: Priority | None
    due_date: date | None
    assignee: str | None
    labels: list[Title] | None
    # Needed because null means no change.
    clear: list[Literal["priority", "due_date", "assignee", "labels"]]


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
    message: str = Field(min_length=1, max_length=4000)
    history: list[Message] = Field(default=[], max_length=20)
    # The user's date, which can differ from the server's.
    today: date = Field(default_factory=date.today)


class ChatResponse(BaseModel):
    reply: str
    # The new board, or null if it did not change.
    board: Board | None


def ask_ai(board: Board, request: ChatRequest, access: EditableBoard) -> AIReply:
    members = [member["username"] for member in db.list_members(access.board_id)]
    context = (
        f"\nToday is {request.today:%A} {request.today}."
        f" The user is {access.user.username}."
        f" The board's members are: {', '.join(members)}.\n"
        f'\nThe board, called "{access.name}", as it is now:\n'
    )
    messages = [
        {"role": "system", "content": PROMPT + context + board.model_dump_json()},
        *(message.model_dump() for message in request.history),
        {"role": "user", "content": request.message},
    ]
    try:
        return AIReply.model_validate_json(ai.complete(messages, RESPONSE_FORMAT))
    except ValidationError as error:
        raise ai.AIError(
            "The AI gave an invalid reply. Please try again.", str(error)
        ) from error


def edit(card: Card, operation: EditCard) -> None:
    if operation.title is not None:
        card.title = operation.title
    if operation.details is not None:
        card.details = operation.details
    if operation.priority is not None:
        card.priority = operation.priority
    if operation.due_date is not None:
        card.dueDate = operation.due_date
    if operation.assignee is not None:
        card.assignee = operation.assignee
    if operation.labels is not None:
        card.labels = operation.labels

    if "priority" in operation.clear:
        card.priority = None
    if "due_date" in operation.clear:
        card.dueDate = None
    if "assignee" in operation.clear:
        card.assignee = None
    if "labels" in operation.clear:
        card.labels = []


def apply(operation: Operation, board: Board) -> None:
    if isinstance(operation, CreateCard):
        card_id = f"card-{uuid.uuid4().hex}"
        board.cards[card_id] = Card(
            id=card_id,
            title=operation.title,
            details=operation.details,
            priority=operation.priority,
            dueDate=operation.due_date,
            assignee=operation.assignee,
            labels=operation.labels,
        )
        column_id = operation.column_id
    else:
        card_id = operation.card_id
        if card_id not in board.cards:
            raise ai.AIError(
                "The AI tried to change a card that doesn't exist, so nothing was"
                " changed. Please try again.",
                card_id,
            )
        if isinstance(operation, EditCard):
            edit(board.cards[card_id], operation)
            return
        column_id = operation.to_column_id

    target = next(c for c in board.columns if c.id == column_id)
    # Already there. Moving it to the end would be a change nobody asked for.
    if card_id in target.cardIds:
        return
    for column in board.columns:
        if card_id in column.cardIds:
            column.cardIds.remove(card_id)
    target.cardIds.append(card_id)


router = APIRouter(prefix="/api/boards/{board_id}/chat")


@router.post("")
def chat(
    request: ChatRequest, access: EditableBoard, response: Response
) -> ChatResponse:
    try:
        board = Board.model_validate_json(db.read_board(access.board_id))
        answer = ask_ai(board, request, access)
        if not answer.operations:
            return ChatResponse(reply=answer.reply, board=None)

        # Checked and loaded again, as the user may have lost access, or the board
        # may have changed, while the AI was replying.
        editable_board(visible_board(access.board_id, access.user))
        saved = db.read_board(access.board_id)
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
        if unknown := unknown_assignees(board, access.board_id):
            raise ai.AIError(
                "The AI tried to assign a card to someone who is not on this board,"
                " so nothing was changed. Please try again.",
                ", ".join(unknown),
            )

        # Saved only once every operation has worked.
        data = board.model_dump_json()
        changes = describe_changes(before, board)
        if not db.write_board(
            access.board_id, data, saved, access.user.id, changes, by_ai=True
        ):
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
