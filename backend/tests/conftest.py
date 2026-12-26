import pytest
from fastapi.testclient import TestClient

from app import auth, db
from app.main import app


@pytest.fixture(autouse=True)
def temporary_state(tmp_path, monkeypatch):
    monkeypatch.setattr(db, "DB_PATH", tmp_path / "data" / "pm.db")
    auth.sessions.clear()


@pytest.fixture
def client():
    # Entering the client runs the app's startup, which creates the database.
    with TestClient(app, base_url="http://localhost") as client:
        yield client


@pytest.fixture
def logged_in(client):
    client.post("/api/login", json={"username": "user", "password": "password"})
    return client
