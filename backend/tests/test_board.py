import pytest
from fastapi.testclient import TestClient

from app import auth, db
from app.main import app


@pytest.fixture
def board(logged_in):
    return logged_in.get("/api/board").json()


def test_get_returns_the_demo_board(board):
    assert [column["title"] for column in board["columns"]] == [
        "Backlog",
        "Discovery",
        "In Progress",
        "Review",
        "Done",
    ]
    assert len(board["cards"]) == 8


def rename_column(board):
    board["columns"][0]["title"] = "Ideas"


def move_card(board):
    board["columns"][4]["cardIds"].insert(0, board["columns"][0]["cardIds"].pop(0))


def reorder_cards(board):
    board["columns"][0]["cardIds"].reverse()


def edit_card(board):
    board["cards"]["card-1"].update(title="Café 日本", details="")


def add_card(board):
    board["cards"]["card-new"] = {"id": "card-new", "title": "New", "details": "Notes"}
    board["columns"][2]["cardIds"].append("card-new")


def delete_card(board):
    del board["cards"]["card-1"]
    board["columns"][0]["cardIds"].remove("card-1")


def delete_all_cards(board):
    board["cards"] = {}
    for column in board["columns"]:
        column["cardIds"] = []


def test_refuses_a_save_based_on_an_outdated_board(logged_in, board):
    tag = logged_in.get("/api/board").headers["etag"]
    rename_column(board)
    first = logged_in.put("/api/board", json=board, headers={"If-Match": tag})
    assert first.status_code == 204

    edited = {**board, "columns": [*board["columns"]]}
    edited["columns"][0] = {**board["columns"][0], "title": "Outdated"}
    response = logged_in.put("/api/board", json=edited, headers={"If-Match": tag})
    assert response.status_code == 409
    assert logged_in.get("/api/board").json() == board

    # The first save returned the tag to use for the next one.
    response = logged_in.put(
        "/api/board", json=edited, headers={"If-Match": first.headers["etag"]}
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
        delete_card,
        delete_all_cards,
    ],
)
def test_changes_are_saved(logged_in, board, change):
    change(board)
    assert logged_in.put("/api/board", json=board).status_code == 204
    assert logged_in.get("/api/board").json() == board


def test_changes_survive_a_restart(logged_in, board):
    rename_column(board)
    logged_in.put("/api/board", json=board)

    with TestClient(
        app, base_url="http://localhost", cookies=logged_in.cookies
    ) as restarted:
        assert restarted.get("/api/board").json() == board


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
        remove_cards,
    ],
)
def test_invalid_boards_are_rejected(logged_in, board, change):
    change(board)
    assert logged_in.put("/api/board", json=board).status_code == 422
    assert logged_in.get("/api/board").json() != board
    assert logged_in.get("/api/board").json()["columns"][0]["cardIds"] == [
        "card-1",
        "card-2",
    ]


def test_login_is_required(client):
    before = db.read_board("user")
    assert client.get("/api/board").status_code == 401
    response = client.put("/api/board", content=before)
    assert response.status_code == 401
    assert db.read_board("user") == before


def test_users_cannot_reach_each_others_boards(logged_in, board):
    db.create_user("second", db.read_board("user"))
    auth.sessions["second-token"] = "second"
    second = TestClient(
        app, base_url="http://localhost", cookies={"session": "second-token"}
    )

    changed = second.get("/api/board").json()
    rename_column(changed)
    assert second.put("/api/board", json=changed).status_code == 204

    assert second.get("/api/board").json() == changed
    assert logged_in.get("/api/board").json() == board
