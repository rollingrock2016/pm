import pytest
from fastapi.testclient import TestClient

from app import auth
from app.main import app


@pytest.fixture
def client():
    auth.sessions.clear()
    return TestClient(app)


@pytest.fixture
def logged_in(client):
    client.post("/api/login", json={"username": "user", "password": "password"})
    return client
