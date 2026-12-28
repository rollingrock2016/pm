import json

import pytest

from app import db

NEW = {"username": "new", "password": "password-1"}


def test_lists_users(logged_in, sign_up):
    sign_up("other").post("/api/boards", json={"name": "Theirs"})
    # Being on someone else's board does not count.
    logged_in.put("/api/boards/1/members/other", json={"role": "editor"})
    assert logged_in.get("/api/users").json() == [
        {"username": "other", "isAdmin": False, "boardCount": 1},
        {"username": "user", "isAdmin": True, "boardCount": 1},
    ]


@pytest.mark.parametrize("is_admin", [True, False])
def test_creates_users(logged_in, is_admin):
    response = logged_in.post("/api/users", json={**NEW, "isAdmin": is_admin})
    assert response.status_code == 201
    assert logged_in.post("/api/users", json=NEW).status_code == 409
    # Creating someone else does not log the admin in as them.
    assert logged_in.get("/api/me").json()["username"] == "user"

    assert logged_in.post("/api/login", json=NEW).json() == {
        "username": "new",
        "isAdmin": is_admin,
    }


def test_makes_and_unmakes_admins(logged_in, sign_up):
    other = sign_up("other")
    assert other.get("/api/users").status_code == 403
    logged_in.patch("/api/users/other", json={"isAdmin": True})
    assert other.get("/api/users").status_code == 200
    logged_in.patch("/api/users/other", json={"isAdmin": False})
    assert other.get("/api/users").status_code == 403


def test_resetting_a_password_logs_the_user_out(logged_in, sign_up):
    other = sign_up("other")
    response = logged_in.patch("/api/users/other", json={"password": "password-2"})
    assert response.status_code == 204
    assert other.get("/api/me").status_code == 401
    credentials = {"username": "other", "password": "password-2"}
    assert other.post("/api/login", json=credentials).status_code == 200


def test_deleting_a_user(logged_in, sign_up):
    other = sign_up("other")
    theirs = other.post("/api/boards", json={"name": "Theirs"}).json()["id"]
    other.put(f"/api/boards/{theirs}/members/user", json={"role": "editor"})
    logged_in.put("/api/boards/1/members/other", json={"role": "editor"})
    board = logged_in.get("/api/boards/1/content").json()
    board["cards"]["card-1"]["assignee"] = "other"
    board["cards"]["card-2"]["assignee"] = "user"
    assert other.put("/api/boards/1/content", json=board).status_code == 204
    other.post("/api/boards/1/cards/card-1/comments", json={"body": "Hello"})

    assert logged_in.delete("/api/users/other").status_code == 204
    assert other.get("/api/me").status_code == 401
    assert logged_in.get(f"/api/boards/{theirs}").status_code == 404

    # What they did on other people's boards stays, without their name.
    cards = logged_in.get("/api/boards/1/content").json()["cards"]
    assert cards["card-1"]["assignee"] is None
    assert cards["card-2"]["assignee"] == "user"
    (comment,) = logged_in.get("/api/boards/1/cards/card-1/comments").json()
    assert (comment["username"], comment["body"]) == (None, "Hello")
    assert logged_in.get("/api/boards/1/activity").json()[0]["username"] is None


def test_admins_cannot_lock_themselves_out(logged_in):
    assert logged_in.delete("/api/users/user").status_code == 409
    assert (
        logged_in.patch("/api/users/user", json={"isAdmin": False}).status_code == 409
    )
    assert logged_in.get("/api/me").json()["isAdmin"] is True


def test_unknown_users(logged_in):
    assert logged_in.delete("/api/users/nobody").status_code == 404
    assert logged_in.patch("/api/users/nobody", json={}).status_code == 404


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("GET", "/api/users", None),
        ("POST", "/api/users", NEW),
        ("PATCH", "/api/users/user", {"isAdmin": False}),
        ("DELETE", "/api/users/user", None),
    ],
)
def test_only_admins(client, sign_up, method, path, body):
    other = sign_up("other")
    content = json.dumps(body) if body else None
    assert client.request(method, path, content=content).status_code == 401
    assert other.request(method, path, content=content).status_code == 403
    assert {user["username"] for user in db.list_users()} == {"user", "other"}
