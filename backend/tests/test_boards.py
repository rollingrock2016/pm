import pytest


@pytest.fixture
def share(logged_in, sign_up):
    """Puts someone new on the demo board, and returns their client."""

    def create(role, username="other"):
        other = sign_up(username)
        response = logged_in.put(
            f"/api/boards/1/members/{username}", json={"role": role}
        )
        assert response.status_code == 204
        return other

    return create


def content(client, board_id=1):
    return client.get(f"/api/boards/{board_id}/content").json()


def save(client, board, board_id=1):
    return client.put(f"/api/boards/{board_id}/content", json=board)


def comment(client, body="Hello", card_id="card-1"):
    return client.post(
        f"/api/boards/1/cards/{card_id}/comments", json={"body": body}
    )


def comments(client, card_id="card-1"):
    return client.get(f"/api/boards/1/cards/{card_id}/comments").json()


def test_lists_boards_with_their_progress(logged_in):
    board = content(logged_in)
    board["cards"]["card-1"]["dueDate"] = "2027-01-31"
    # Done, so no longer due.
    board["cards"]["card-7"]["dueDate"] = "2027-01-01"
    save(logged_in, board)

    (summary,) = logged_in.get("/api/boards").json()
    assert summary.pop("updatedAt").endswith("Z")
    assert summary == {
        "id": 1,
        "name": "Demo project",
        "role": "owner",
        "owner": "user",
        "cardCount": 8,
        "doneCount": 2,
        "dueDates": ["2027-01-31"],
    }


def test_creates_several_boards(logged_in):
    first = logged_in.post("/api/boards", json={"name": " First "})
    assert first.status_code == 201
    assert first.json() == {
        "id": 2,
        "name": "First",
        "role": "owner",
        "members": [{"username": "user", "role": "owner"}],
    }
    logged_in.post("/api/boards", json={"name": "Second"})
    assert {board["name"] for board in logged_in.get("/api/boards").json()} == {
        "Demo project",
        "First",
        "Second",
    }

    board = content(logged_in, 2)
    assert board["cards"] == {}
    assert [column["title"] for column in board["columns"]] == [
        "Backlog",
        "Discovery",
        "In Progress",
        "Review",
        "Done",
    ]
    # Changing one leaves the others alone.
    board["columns"][0]["title"] = "Ideas"
    save(logged_in, board, 2)
    assert content(logged_in, 1)["columns"][0]["title"] == "Backlog"
    assert content(logged_in, 3)["columns"][0]["title"] == "Backlog"


@pytest.mark.parametrize("name", ["", "  ", "x" * 81])
def test_checks_board_names(logged_in, name):
    assert logged_in.post("/api/boards", json={"name": name}).status_code == 422
    assert logged_in.patch("/api/boards/1", json={"name": name}).status_code == 422


def test_renames_and_deletes_boards(logged_in):
    assert logged_in.patch("/api/boards/1", json={"name": "New"}).status_code == 204
    assert logged_in.get("/api/boards/1").json()["name"] == "New"
    assert logged_in.delete("/api/boards/1").status_code == 204
    assert logged_in.get("/api/boards/1").status_code == 404
    assert logged_in.get("/api/boards").json() == []


def test_shares_a_board(logged_in, share):
    other = share("viewer")
    details = other.get("/api/boards/1").json()
    assert details["role"] == "viewer"
    assert details["members"] == [
        {"username": "user", "role": "owner"},
        {"username": "other", "role": "viewer"},
    ]
    (summary,) = other.get("/api/boards").json()
    assert (summary["owner"], summary["role"]) == ("user", "viewer")

    board = content(other)
    board["columns"][0]["title"] = "Ideas"
    assert save(other, board).status_code == 403
    logged_in.put("/api/boards/1/members/other", json={"role": "editor"})
    assert save(other, board).status_code == 204
    assert content(logged_in) == board


@pytest.mark.parametrize(
    ("username", "role", "status"),
    [
        ("nobody", "editor", 404),
        ("user", "viewer", 409),
        ("other", "owner", 422),
    ],
)
def test_checks_new_members(logged_in, sign_up, username, role, status):
    sign_up("other")
    response = logged_in.put(f"/api/boards/1/members/{username}", json={"role": role})
    assert response.status_code == status
    assert len(logged_in.get("/api/boards/1").json()["members"]) == 1


def test_removing_a_member_unassigns_their_cards(logged_in, share):
    other = share("editor")
    board = content(logged_in)
    board["cards"]["card-1"]["assignee"] = "other"
    board["cards"]["card-2"]["assignee"] = "user"
    assert save(logged_in, board).status_code == 204

    assert logged_in.delete("/api/boards/1/members/other").status_code == 204
    assert other.get("/api/boards/1").status_code == 404
    cards = content(logged_in)["cards"]
    assert cards["card-1"]["assignee"] is None
    assert cards["card-2"]["assignee"] == "user"


def test_leaving_a_board(logged_in, share):
    other = share("viewer")
    share("editor", "third")
    assert other.delete("/api/boards/1/members/third").status_code == 403
    assert other.delete("/api/boards/1/members/other").status_code == 204
    assert other.get("/api/boards").json() == []
    assert logged_in.delete("/api/boards/1/members/user").status_code == 409
    assert logged_in.delete("/api/boards/1/members/other").status_code == 404
    assert logged_in.delete("/api/boards/1/members/nobody").status_code == 404


# Every route for one board, with the least role that can use it.
ROUTES = [
    ("GET", "", None, "viewer"),
    ("GET", "/content", None, "viewer"),
    ("GET", "/activity", None, "viewer"),
    ("GET", "/cards/card-1/comments", None, "viewer"),
    ("PUT", "/content", "board", "editor"),
    ("POST", "/cards/card-1/comments", {"body": "Hi"}, "editor"),
    ("DELETE", "/comments/1", None, "editor"),
    ("PATCH", "", {"name": "Stolen"}, "owner"),
    ("PUT", "/members/other", {"role": "editor"}, "owner"),
    ("DELETE", "/members/user", None, "owner"),
    ("DELETE", "", None, "owner"),
]


@pytest.mark.parametrize("role", [None, "viewer", "editor"])
@pytest.mark.parametrize(("method", "path", "body", "least"), ROUTES)
def test_roles_are_enforced(logged_in, share, sign_up, role, method, path, body, least):
    comment(logged_in)
    before = content(logged_in)
    other = share(role) if role else sign_up("other")
    if body == "board":
        body = before
    status = other.request(method, f"/api/boards/1{path}", json=body).status_code

    if role is None:
        assert status == 404
    elif (role, least) in [("viewer", "editor"), ("viewer", "owner"), ("editor", "owner")]:
        assert status == 403
    elif path == "/comments/1":
        assert status == 404  # Someone else's comment.
    else:
        assert status in (200, 204)
    # Nothing refused had any effect.
    assert logged_in.get("/api/boards/1").json()["name"] == "Demo project"
    assert content(logged_in) == before
    assert "Hello" in [each["body"] for each in comments(logged_in)]


@pytest.mark.parametrize(("method", "path", "body", "least"), ROUTES)
def test_login_is_required(client, method, path, body, least):
    response = client.request(method, f"/api/boards/1{path}", json=body)
    assert response.status_code == 401


def test_login_is_required_for_lists(client):
    assert client.get("/api/boards").status_code == 401
    assert client.get("/api/tasks").status_code == 401
    assert client.post("/api/boards", json={"name": "New"}).status_code == 401


def test_tasks_come_from_every_board(logged_in, share):
    other = share("editor")
    board = content(logged_in)
    board["cards"]["card-1"]["assignee"] = "other"
    board["cards"]["card-2"].update(assignee="other", dueDate="2027-02-01")
    board["cards"]["card-3"]["assignee"] = "user"
    board["cards"]["card-7"]["assignee"] = "other"  # Done
    save(logged_in, board)

    own = other.post("/api/boards", json={"name": "Own"}).json()["id"]
    board = content(other, own)
    board["cards"]["card-9"] = {
        "id": "card-9",
        "title": "Mine",
        "details": "",
        "assignee": "other",
        "dueDate": "2027-01-01",
    }
    board["columns"][2]["cardIds"] = ["card-9"]
    assert save(other, board, own).status_code == 204

    assert [
        (task["boardName"], task["columnTitle"], task["card"]["id"])
        for task in other.get("/api/tasks").json()
    ] == [
        ("Own", "In Progress", "card-9"),
        ("Demo project", "Backlog", "card-2"),
        ("Demo project", "Backlog", "card-1"),
    ]


def test_comments(logged_in, share):
    other = share("editor")
    assert comment(logged_in, " First ").status_code == 204
    assert comment(other, "Second").status_code == 204
    comment(logged_in, "Elsewhere", "card-2")
    first, second = comments(logged_in)
    assert (first["username"], first["body"]) == ("user", "First")
    assert (second["username"], second["body"]) == ("other", "Second")

    # Editors can only delete their own. The owner can delete any.
    assert other.delete(f"/api/boards/1/comments/{first['id']}").status_code == 404
    assert logged_in.delete(f"/api/boards/1/comments/{second['id']}").status_code == 204
    assert comments(logged_in) == [first]


def test_comments_belong_to_one_board(logged_in):
    comment(logged_in)
    logged_in.post("/api/boards", json={"name": "Second"})
    (first,) = comments(logged_in)
    assert (
        logged_in.delete(f"/api/boards/2/comments/{first['id']}").status_code == 404
    )
    assert logged_in.get("/api/boards/2/cards/card-1/comments").json() == []


@pytest.mark.parametrize(
    ("body", "card_id", "status"),
    [("  ", "card-1", 422), ("x" * 2001, "card-1", 422), ("Hi", "missing", 404)],
)
def test_checks_comments(logged_in, body, card_id, status):
    assert comment(logged_in, body, card_id).status_code == status


def test_deleting_a_card_deletes_its_comments(logged_in):
    comment(logged_in, "On one")
    comment(logged_in, "On two", "card-2")
    board = content(logged_in)
    card = board["cards"].pop("card-1")
    board["columns"][0]["cardIds"].remove("card-1")
    save(logged_in, board)
    board["cards"]["card-1"] = card
    board["columns"][0]["cardIds"].append("card-1")
    save(logged_in, board)

    assert comments(logged_in) == []
    assert len(comments(logged_in, "card-2")) == 1


def test_activity_lists_the_latest_changes_first(logged_in, share):
    other = share("editor")
    for client, title in [(logged_in, "Ideas"), (other, "Later")]:
        board = content(client)
        board["columns"][0]["title"] = title
        save(client, board)

    activity = other.get("/api/boards/1/activity").json()
    assert [(each["username"], each["byAi"], each["text"]) for each in activity] == [
        ("other", False, 'renamed the column "Ideas" to "Later"'),
        ("user", False, 'renamed the column "Backlog" to "Ideas"'),
    ]
