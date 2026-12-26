import pytest


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_root_serves_the_board(client):
    response = client.get("/")
    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "Kanban Studio" in response.text


@pytest.mark.parametrize("host", ["localhost:8000", "127.0.0.1:8001"])
def test_accepts_this_machine(client, host):
    assert client.get("/api/health", headers={"Host": host}).status_code == 200


@pytest.mark.parametrize("path", ["/", "/api/health"])
def test_rejects_other_hosts(client, path):
    assert client.get(path, headers={"Host": "evil.example"}).status_code == 400
