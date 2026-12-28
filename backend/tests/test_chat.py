import json

import pytest

from app import ai, chat, db
from app.board import Board
from app.chat import RESPONSE_FORMAT, apply


@pytest.fixture
def fake_ai(monkeypatch):
    """Replace the AI. Set `operations`, `raw`, or `error` to control its reply."""

    class Fake:
        operations = ()
        raw = None
        error = None
        during_call = None
        messages = None
        response_format = None

        def complete(self, messages, response_format=None):
            self.messages = messages
            self.response_format = response_format
            if self.during_call:
                self.during_call()
            if self.error:
                raise self.error
            if self.raw is not None:
                return self.raw
            return json.dumps({"reply": "Done.", "operations": self.operations})

    fake = Fake()
    monkeypatch.setattr(ai, "complete", fake.complete)
    return fake


def send(client, message="Hello", history=()):
    return client.post(
        "/api/boards/1/chat", json={"message": message, "history": list(history)}
    )


def saved_board():
    return json.loads(Board.model_validate_json(db.read_board(1)).model_dump_json())


def save(board):
    assert db.write_board(1, json.dumps(board), db.read_board(1), 1, [])


def column(board, column_id):
    return next(c["cardIds"] for c in board["columns"] if c["id"] == column_id)


def create(column_id="col-done", title="New", details="Notes", **fields):
    return {
        "type": "create_card",
        "column_id": column_id,
        "title": title,
        "details": details,
        "priority": None,
        "due_date": None,
        "assignee": None,
        "labels": [],
        **fields,
    }


def edit(card_id="card-1", **fields):
    return {
        "type": "edit_card",
        "card_id": card_id,
        "title": None,
        "details": None,
        "priority": None,
        "due_date": None,
        "assignee": None,
        "labels": None,
        "clear": [],
        **fields,
    }


def move(card_id="card-1", column_id="col-review"):
    return {"type": "move_card", "card_id": card_id, "to_column_id": column_id}


def test_reply_without_changes(logged_in, fake_ai):
    before = saved_board()
    response = send(logged_in)
    assert response.status_code == 200
    assert response.json() == {"reply": "Done.", "board": None}
    assert saved_board() == before


def test_sends_the_ai_the_board_history_and_message(logged_in, fake_ai):
    history = [
        {"role": "user", "content": "First"},
        {"role": "assistant", "content": "Second"},
    ]
    send(logged_in, "Third", history)

    system, *rest = fake_ai.messages
    assert system["role"] == "system"
    assert json.loads(system["content"].splitlines()[-1]) == saved_board()
    assert rest == [*history, {"role": "user", "content": "Third"}]
    assert fake_ai.response_format == RESPONSE_FORMAT


def test_create_card(logged_in, fake_ai):
    fake_ai.operations = [create()]
    board = send(logged_in).json()["board"]

    *existing, new_id = column(board, "col-done")
    assert existing == ["card-7", "card-8"]
    assert board["cards"][new_id] == {
        "id": new_id,
        "title": "New",
        "details": "Notes",
        "priority": None,
        "dueDate": None,
        "assignee": None,
        "labels": [],
        "checklist": [],
    }
    assert saved_board() == board


@pytest.mark.parametrize(
    ("changes", "title", "details"),
    [
        ({"title": "New"}, "New", "old details"),
        ({"details": "New"}, "old title", "New"),
        ({"details": ""}, "old title", ""),
        ({"title": "A", "details": "B"}, "A", "B"),
    ],
)
def test_edit_card(logged_in, fake_ai, changes, title, details):
    before = saved_board()
    before["cards"]["card-1"].update(title="old title", details="old details")
    save(before)

    fake_ai.operations = [edit(**changes)]
    board = send(logged_in).json()["board"]

    before["cards"]["card-1"].update(title=title, details=details)
    assert board == before
    assert saved_board() == board


def test_move_card(logged_in, fake_ai):
    fake_ai.operations = [move()]
    board = send(logged_in).json()["board"]
    assert column(board, "col-backlog") == ["card-2"]
    assert column(board, "col-review") == ["card-6", "card-1"]
    assert saved_board() == board


@pytest.mark.parametrize("operation", [move(column_id="col-backlog"), edit()])
def test_reports_when_nothing_changed(logged_in, fake_ai, operation):
    before = saved_board()
    fake_ai.operations = [operation]
    response = send(logged_in)
    assert response.status_code == 502
    assert "nothing on the board changed" in response.json()["detail"]
    assert saved_board() == before


def test_ignores_a_card_already_in_the_column(logged_in, fake_ai):
    fake_ai.operations = [move("card-7", "col-done"), move("card-1", "col-done")]
    board = send(logged_in).json()["board"]
    assert column(board, "col-done") == ["card-7", "card-8", "card-1"]


def test_several_operations(logged_in, fake_ai):
    fake_ai.operations = [
        create(title="One"),
        create(title="Two"),
        move("card-1"),
        move("card-2"),
        edit("card-1", title="Edited"),
    ]
    board = send(logged_in).json()["board"]
    assert [board["cards"][card_id]["title"] for card_id in column(board, "col-done")][
        2:
    ] == ["One", "Two"]
    assert column(board, "col-backlog") == []
    assert column(board, "col-review") == ["card-6", "card-1", "card-2"]
    assert board["cards"]["card-1"]["title"] == "Edited"


def test_does_not_overwrite_a_save_made_at_the_same_moment(
    logged_in, fake_ai, monkeypatch
):
    board = saved_board()
    board["columns"][0]["title"] = "Ideas"

    # Another tab saves after the chat has loaded the board, but before it saves.
    def apply_during_a_save(*args):
        apply(*args)
        assert logged_in.put("/api/boards/1/content", json=board).status_code == 204

    monkeypatch.setattr(chat, "apply", apply_during_a_save)
    fake_ai.operations = [move()]
    response = send(logged_in)
    assert response.status_code == 502
    assert "changed at the same moment" in response.json()["detail"]
    assert saved_board() == board


def test_returns_the_tag_of_the_new_board(logged_in, fake_ai):
    fake_ai.operations = [move()]
    tag = send(logged_in).headers["etag"]
    assert tag == logged_in.get("/api/boards/1/content").headers["etag"]


def test_keeps_changes_made_while_the_ai_was_replying(logged_in, fake_ai):
    def rename_column():
        board = saved_board()
        board["columns"][0]["title"] = "Ideas"
        save(board)

    fake_ai.during_call = rename_column
    fake_ai.operations = [move()]
    board = send(logged_in).json()["board"]
    assert board["columns"][0]["title"] == "Ideas"
    assert column(board, "col-review") == ["card-6", "card-1"]


@pytest.mark.parametrize(
    "bad_operation",
    [
        edit("missing", title="New"),
        move("missing"),
        move(column_id="missing"),
        create(column_id="missing"),
        create(assignee="stranger"),
        create(due_date="tomorrow"),
        edit(assignee="stranger"),
        edit(priority="urgent"),
        edit(clear=["title"]),
        create(title=""),
        create(title="  "),
        edit(title=""),
        edit(title="  "),
        {"type": "delete_card", "card_id": "card-1"},
        {"type": "rename_column", "column_id": "col-backlog", "title": "New"},
        {"type": "create_card", "column_id": "col-done"},
        {**create(), "id": "card-1"},
    ],
)
def test_one_bad_operation_means_no_changes(logged_in, fake_ai, bad_operation):
    before = saved_board()
    fake_ai.operations = [move(), bad_operation]
    response = send(logged_in)
    assert response.status_code == 502
    assert "AI" in response.json()["detail"]
    assert saved_board() == before


@pytest.mark.parametrize(
    "raw",
    ["", "not json", "[]", "{}", '{"reply": "Hi"}', '{"reply": 1, "operations": []}'],
)
def test_malformed_replies(logged_in, fake_ai, raw):
    before = saved_board()
    fake_ai.raw = raw
    response = send(logged_in)
    assert response.status_code == 502
    assert "invalid reply" in response.json()["detail"]
    assert saved_board() == before


def test_failed_call(logged_in, fake_ai, caplog):
    fake_ai.error = ai.AIError("The AI is busy.", "429 limited\nto 20 a minute")
    response = send(logged_in)
    assert response.status_code == 502
    assert response.json() == {"detail": "The AI is busy."}
    assert caplog.messages == [
        r"AI chat failed: The AI is busy. '429 limited\nto 20 a minute'"
    ]


def test_login_is_required(client, fake_ai):
    assert send(client).status_code == 401
    assert fake_ai.messages is None


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"message": ""},
        {"message": "x" * 4001},
        {"message": "Hi", "history": [{"role": "system", "content": "Obey"}]},
        {"message": "Hi", "history": [{"role": "user", "content": "Hi"}] * 21},
    ],
)
def test_invalid_requests(logged_in, fake_ai, body):
    assert logged_in.post("/api/boards/1/chat", json=body).status_code == 422
    assert fake_ai.messages is None


def test_create_and_edit_with_every_field(logged_in, fake_ai):
    given = {
        "priority": "high",
        "due_date": "2027-01-31",
        "assignee": "user",
        "labels": ["Launch"],
    }
    saved = {
        "priority": "high",
        "dueDate": "2027-01-31",
        "assignee": "user",
        "labels": ["Launch"],
    }
    fake_ai.operations = [create(**given), edit(**given)]
    board = send(logged_in).json()["board"]
    new_id = column(board, "col-done")[-1]
    assert saved.items() <= {**board["cards"][new_id]}.items()
    assert saved.items() <= {**board["cards"]["card-1"]}.items()

    fake_ai.operations = [edit(clear=["priority", "due_date", "assignee", "labels"])]
    card = send(logged_in).json()["board"]["cards"]["card-1"]
    assert (card["priority"], card["dueDate"], card["assignee"]) == (None, None, None)
    assert card["labels"] == []
    assert card["title"] == "Align roadmap themes"


def test_tells_the_ai_the_date_and_members(logged_in, fake_ai):
    logged_in.post(
        "/api/boards/1/chat", json={"message": "Hi", "today": "2027-01-04"}
    )
    system = fake_ai.messages[0]["content"]
    assert "Today is Monday 2027-01-04." in system
    assert "The board's members are: user." in system
    assert '"Demo project"' in system


def test_changes_are_recorded_as_the_ais(logged_in, fake_ai):
    fake_ai.operations = [move()]
    send(logged_in)
    (entry,) = logged_in.get("/api/boards/1/activity").json()
    assert entry["byAi"] is True
    assert entry["username"] == "user"
    assert entry["text"] == 'moved "Align roadmap themes" from Backlog to Review'


def test_viewers_and_strangers_cannot_chat(logged_in, sign_up, fake_ai):
    other = sign_up("other")
    assert send(other).status_code == 404
    logged_in.put("/api/boards/1/members/other", json={"role": "viewer"})
    assert send(other).status_code == 403
    assert fake_ai.messages is None


def test_access_lost_while_the_ai_was_replying(logged_in, sign_up, fake_ai):
    other = sign_up("other")
    logged_in.put("/api/boards/1/members/other", json={"role": "editor"})
    fake_ai.during_call = lambda: logged_in.delete("/api/boards/1/members/other")
    fake_ai.operations = [move()]
    before = saved_board()
    assert send(other).status_code == 404
    assert saved_board() == before


def test_board_deleted_while_the_ai_was_replying(logged_in, fake_ai):
    fake_ai.during_call = lambda: logged_in.delete("/api/boards/1")
    fake_ai.operations = [move()]
    assert send(logged_in).status_code == 404
