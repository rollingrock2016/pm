import time

import pytest
from fastapi.testclient import TestClient

from app import auth, db
from app.main import app


def login(client, username="user", password="password"):
    return client.post("/api/login", json={"username": username, "password": password})


def test_login_sets_an_http_only_cookie(client):
    response = login(client)
    assert response.status_code == 200
    assert response.json() == {"username": "user", "isAdmin": True}
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=lax" in cookie


@pytest.mark.parametrize(
    ("username", "password"),
    [("user", "wrong"), ("wrong", "password"), ("", ""), ("user", "Password")],
)
def test_wrong_credentials_are_rejected(client, username, password):
    response = login(client, username, password)
    assert response.status_code == 401
    assert "set-cookie" not in response.headers
    assert client.get("/api/me").status_code == 401


def test_usernames_ignore_case_and_spaces(client):
    assert login(client, " User ").json()["username"] == "user"


def test_missing_credentials_are_rejected(client):
    assert client.post("/api/login", json={}).status_code == 422


def test_me_requires_a_session(client):
    assert client.get("/api/me").status_code == 401


def test_me_rejects_an_unknown_session(client):
    client.cookies.set("session", "made-up")
    assert client.get("/api/me").status_code == 401


def test_me_returns_the_user(logged_in):
    response = logged_in.get("/api/me")
    assert response.status_code == 200
    assert response.json() == {"username": "user", "isAdmin": True}


def test_logout_invalidates_the_session(logged_in):
    token = logged_in.cookies["session"]
    assert logged_in.post("/api/logout").status_code == 204
    assert "session" not in logged_in.cookies

    logged_in.cookies.set("session", token)
    assert logged_in.get("/api/me").status_code == 401


def test_logout_without_a_session(client):
    assert client.post("/api/logout").status_code == 204


def test_sessions_survive_a_restart(logged_in):
    with TestClient(
        app, base_url="http://localhost", cookies=logged_in.cookies
    ) as restarted:
        assert restarted.get("/api/me").status_code == 200


def test_sessions_expire(logged_in, monkeypatch):
    later = time.time() + auth.SESSION_SECONDS + 1
    monkeypatch.setattr(time, "time", lambda: later)
    assert logged_in.get("/api/me").status_code == 401

    # The next login clears out the expired one.
    login(logged_in)
    with db.connect() as connection:
        assert connection.execute("SELECT count(*) FROM sessions").fetchone()[0] == 1


def test_neither_passwords_nor_tokens_are_stored(logged_in):
    stored = db.DB_PATH.read_bytes()
    assert logged_in.cookies["session"].encode() not in stored
    assert b"password-1" not in stored
    assert auth.hash_password("same") != auth.hash_password("same")


def test_register_logs_in(client):
    response = client.post(
        "/api/register", json={"username": " New.User ", "password": "password-1"}
    )
    assert response.status_code == 201
    assert response.json() == {"username": "new.user", "isAdmin": False}
    assert client.get("/api/me").json() == response.json()
    assert client.get("/api/boards").json() == []

    client.post("/api/logout")
    assert login(client, "new.user", "password-1").status_code == 200


@pytest.mark.parametrize("username", ["user", "USER"])
def test_register_refuses_a_taken_username(client, username):
    response = client.post(
        "/api/register", json={"username": username, "password": "password-1"}
    )
    assert response.status_code == 409
    assert response.json() == {"detail": "That username is taken."}
    assert "set-cookie" not in response.headers


@pytest.mark.parametrize(
    ("username", "password"),
    [
        ("ab", "password-1"),
        ("a" * 33, "password-1"),
        ("two words", "password-1"),
        ("a/b/c", "password-1"),
        ("valid", "short"),
        ("valid", "x" * 129),
    ],
)
def test_register_checks_the_format(client, username, password):
    response = client.post(
        "/api/register", json={"username": username, "password": password}
    )
    assert response.status_code == 422


def test_change_password(logged_in):
    old_token = logged_in.cookies["session"]
    response = logged_in.put(
        "/api/me/password", json={"current": "password", "new": "password-2"}
    )
    assert response.status_code == 204
    assert logged_in.get("/api/me").status_code == 200

    other = TestClient(app, base_url="http://localhost", cookies={"session": old_token})
    assert other.get("/api/me").status_code == 401
    assert login(other).status_code == 401
    assert login(other, password="password-2").status_code == 200


def test_change_password_needs_the_current_one(logged_in):
    response = logged_in.put(
        "/api/me/password", json={"current": "wrong", "new": "password-2"}
    )
    assert response.status_code == 403
    assert login(logged_in).status_code == 200


def test_too_many_wrong_passwords(client, sign_up, monkeypatch):
    sign_up("other")
    for _ in range(auth.MAX_FAILURES):
        assert login(client, password="wrong").status_code == 401
    # Even the right one, or guessing could go on.
    assert login(client).status_code == 429
    assert login(client, "other", "password-1").status_code == 200

    later = time.monotonic() + 61
    monkeypatch.setattr(time, "monotonic", lambda: later)
    assert login(client).status_code == 200
