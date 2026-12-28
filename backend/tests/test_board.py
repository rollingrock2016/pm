import json

import pytest
from fastapi.testclient import TestClient

from app import db
from app.board import Board, describe_changes
from app.main import app

CONTENT = "/api/boards/1/content"


@pytest.fixture
def board(logged_in):
    return logged_in.get(CONTENT).json()


def test_get_returns_the_demo_board(board):
    assert [column["title"] for column in board["columns"]] == [
        "Backlog",
        "Discovery",
        "In Progress",
        "Review",
        "Done",
    ]
    assert len(board["cards"]) == 8


def full_card(**fields):
    return {
        "details": "",
        "priority": None,
        "dueDate": None,
        "assignee": None,
        "labels": [],
        "checklist": [],
        **fields,
    }


def rename_column(board):
    board["columns"][0]["title"] = "Ideas"


def move_card(board):
    board["columns"][4]["cardIds"].insert(0, board["columns"][0]["cardIds"].pop(0))


def reorder_cards(board):
    board["columns"][0]["cardIds"].reverse()


def edit_card(board):
    board["cards"]["card-1"].update(title="Café 日本", details="")


def add_card(board):
    board["cards"]["card-new"] = full_card(id="card-new", title="New", details="Notes")
    board["columns"][2]["cardIds"].append("card-new")


def fill_in_card(board):
    board["cards"]["card-1"].update(
        priority="high",
        dueDate="2027-01-31",
        assignee="user",
        labels=["Launch", "Q1"],
        checklist=[{"text": "Draft", "done": True}, {"text": "Send", "done": False}],
    )


def delete_card(board):
    del board["cards"]["card-1"]
    board["columns"][0]["cardIds"].remove("card-1")


def delete_all_cards(board):
    board["cards"] = {}
    for column in board["columns"]:
        column["cardIds"] = []


def test_refuses_a_save_based_on_an_outdated_board(logged_in, board):
    tag = logged_in.get(CONTENT).headers["etag"]
    rename_column(board)
    first = logged_in.put(CONTENT, json=board, headers={"If-Match": tag})
    assert first.status_code == 204

    edited = {**board, "columns": [*board["columns"]]}
    edited["columns"][0] = {**board["columns"][0], "title": "Outdated"}
    response = logged_in.put(CONTENT, json=edited, headers={"If-Match": tag})
    assert response.status_code == 409
    assert logged_in.get(CONTENT).json() == board

    # The first save returned the tag to use for the next one.
    response = logged_in.put(
        CONTENT, json=edited, headers={"If-Match": first.headers["etag"]}
    )
    assert response.status_code == 204


@pytest.mark.parametrize(
    "change",
    [
        rename_column,
        move_card,
        reorder_cards,
        edit_card,
        add_card,
        fill_in_card,
        delete_card,
        delete_all_cards,
    ],
)
def test_changes_are_saved(logged_in, board, change):
    change(board)
    assert logged_in.put(CONTENT, json=board).status_code == 204
    assert logged_in.get(CONTENT).json() == board


def test_changes_survive_a_restart(logged_in, board):
    rename_column(board)
    logged_in.put(CONTENT, json=board)

    with TestClient(
        app, base_url="http://localhost", cookies=logged_in.cookies
    ) as restarted:
        assert restarted.get(CONTENT).json() == board


def remove_column(board):
    board["columns"].pop()
    for card_id in ["card-7", "card-8"]:
        del board["cards"][card_id]


def add_column(board):
    board["columns"].append({"id": "col-new", "title": "New", "cardIds": []})


def reorder_columns(board):
    board["columns"].reverse()


def change_column_id(board):
    board["columns"][0]["id"] = "col-new"


def duplicate_column(board):
    board["columns"][1]["id"] = "col-backlog"


def put_card_in_two_columns(board):
    board["columns"][1]["cardIds"].append("card-1")


def list_card_twice(board):
    board["columns"][0]["cardIds"].append("card-1")


def leave_card_out(board):
    board["columns"][0]["cardIds"].remove("card-1")


def list_unknown_card(board):
    board["columns"][0]["cardIds"].append("missing")


def mismatch_card_id(board):
    board["cards"]["card-1"]["id"] = "card-2"


def remove_card_title(board):
    del board["cards"]["card-1"]["title"]


def blank_card_title(board):
    board["cards"]["card-1"]["title"] = "  "


def blank_column_title(board):
    board["columns"][0]["title"] = ""


def add_unknown_field(board):
    board["cards"]["card-1"]["color"] = "red"


def unknown_priority(board):
    board["cards"]["card-1"]["priority"] = "urgent"


def impossible_date(board):
    board["cards"]["card-1"]["dueDate"] = "2027-02-30"


def assign_to_a_stranger(board):
    board["cards"]["card-1"]["assignee"] = "stranger"


def blank_label(board):
    board["cards"]["card-1"]["labels"] = [" "]


def blank_checklist_item(board):
    board["cards"]["card-1"]["checklist"] = [{"text": "", "done": False}]


def remove_cards(board):
    del board["cards"]


@pytest.mark.parametrize(
    "change",
    [
        remove_column,
        add_column,
        reorder_columns,
        change_column_id,
        duplicate_column,
        put_card_in_two_columns,
        list_card_twice,
        leave_card_out,
        list_unknown_card,
        mismatch_card_id,
        remove_card_title,
        blank_card_title,
        blank_column_title,
        add_unknown_field,
        unknown_priority,
        impossible_date,
        assign_to_a_stranger,
        blank_label,
        blank_checklist_item,
        remove_cards,
    ],
)
def test_invalid_boards_are_rejected(logged_in, board, change):
    change(board)
    assert logged_in.put(CONTENT, json=board).status_code == 422
    assert logged_in.get(CONTENT).json() != board
    assert logged_in.get(CONTENT).json()["columns"][0]["cardIds"] == [
        "card-1",
        "card-2",
    ]


def test_login_is_required(client):
    before = db.read_board(1)
    assert client.get(CONTENT).status_code == 401
    response = client.put(CONTENT, content=before)
    assert response.status_code == 401
    assert db.read_board(1) == before


def test_refuses_a_save_made_at_the_same_moment(logged_in, board, monkeypatch):
    # Someone else saves after the board is checked, but before it is written.
    def change_first(before, after):
        assert db.write_board(1, "{}", db.read_board(1), 1, [])
        return []

    monkeypatch.setattr("app.board.describe_changes", change_first)
    assert logged_in.put(CONTENT, json=board).status_code == 409
    assert db.read_board(1) == "{}"


def test_a_board_that_is_too_large_is_refused(logged_in, board):
    board["cards"]["card-1"]["details"] = "x" * 500_000
    assert logged_in.put(CONTENT, json=board).status_code == 413


def test_loads_cards_saved_by_older_versions(logged_in):
    old = json.loads(db.read_board(1))
    assert "priority" not in old["cards"]["card-1"]
    card = logged_in.get(CONTENT).json()["cards"]["card-1"]
    assert card == full_card(**old["cards"]["card-1"])


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (rename_column, ['renamed the column "Backlog" to "Ideas"']),
        (move_card, ['moved "Align roadmap themes" from Backlog to Done']),
        (reorder_cards, []),
        (
            edit_card,
            ['changed the title, details of "Align roadmap themes"'],
        ),
        (add_card, ['added "New" to In Progress']),
        (delete_card, ['deleted "Align roadmap themes"']),
        (
            fill_in_card,
            [
                'changed the priority, due date, assignee, labels, checklist of "Align'
                + ' roadmap themes"'
            ],
        ),
    ],
)
def test_changes_are_described(board, change, expected):
    before = Board.model_validate(board)
    change(board)
    assert describe_changes(before, Board.model_validate(board)) == expected
