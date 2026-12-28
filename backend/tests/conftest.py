import pytest
from fastapi.testclient import TestClient

from app import auth, db
from app.main import app


@pytest.fixture(autouse=True)
def temporary_state(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "data" / "pm.db")
    # Real hashing is slow on purpose, and nearly every test logs in.
    monkeypatch.setitem(auth.SCRYPT, "n", 2)
    auth.failures.clear()


@pytest.fixture
def client():
    # Entering the client runs the app's startup, which creates the database.
    with TestClient(app, base_url="http://localhost") as client:
        yield client


@pytest.fixture
def logged_in(client):
    """The demo user, who is an admin, and owns board 1."""
    client.post("/api/login", json={"username": "user", "password": "password"})
    return client


@pytest.fixture
def sign_up(client):
    """Creates an account, and returns a client that is logged in to it."""

    def create(username):
        other = TestClient(app, base_url="http://localhost")
        response = other.post(
            "/api/register", json={"username": username, "password": "password-1"}
        )
        assert response.status_code == 201, response.text
        return other

    return create
