import pytest


def test_login_sets_an_http_only_cookie(client):
    response = client.post(
        "/api/login", json={"username": "user", "password": "password"}
    )
    assert response.status_code == 200
    assert response.json() == {"username": "user"}
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=lax" in cookie


@pytest.mark.parametrize(
    ("username", "password"),
    [("user", "wrong"), ("wrong", "password"), ("", ""), ("User", "password")],
)
def test_wrong_credentials_are_rejected(client, username, password):
    response = client.post(
        "/api/login", json={"username": username, "password": password}
    )
    assert response.status_code == 401
    assert "set-cookie" not in response.headers
    assert client.get("/api/me").status_code == 401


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
    assert response.json() == {"username": "user"}


def test_logout_invalidates_the_session(logged_in):
    token = logged_in.cookies["session"]
    assert logged_in.post("/api/logout").status_code == 204
    assert "session" not in logged_in.cookies

    logged_in.cookies.set("session", token)
    assert logged_in.get("/api/me").status_code == 401


def test_logout_without_a_session(client):
    assert client.post("/api/logout").status_code == 204
