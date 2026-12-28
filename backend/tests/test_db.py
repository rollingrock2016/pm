import json
import sqlite3

import pytest

from app import db, demo

DEMO_BOARD = json.loads(demo.BOARD_PATH.read_text(encoding="utf-8"))


@pytest.fixture
def database():
    db.migrate()
    demo.create()


def write(data, replaces=None, changes=()):
    saved = replaces if replaces is not None else db.read_board(1)
    return db.write_board(1, data, saved, 1, list(changes))


def test_a_new_database_has_the_demo_board():
    assert not db.DB_PATH.exists()
    db.migrate()
    demo.create()
    assert json.loads(db.read_board(1)) == DEMO_BOARD


def test_starting_again_leaves_existing_data_alone(database):
    assert write('{"cards": {}}')
    db.migrate()
    demo.create()
    assert db.read_board(1) == '{"cards": {}}'
    assert len(db.list_users()) == 1


def test_a_deleted_demo_user_does_not_come_back(database):
    db.create_user("admin", "hash", is_admin=True)
    db.delete_user(db.find_user("user")["id"])
    demo.create()
    assert [user["username"] for user in db.list_users()] == ["admin"]


def test_upgrades_a_database_from_the_first_version(client):
    """The board saved by the single-user app is kept, and its login still works."""
    db.DB_PATH.unlink()
    changed = json.dumps({**DEMO_BOARD, "cards": DEMO_BOARD["cards"]}, indent=1)
    old = sqlite3.connect(db.DB_PATH)
    old.executescript(
        """
        CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE);
        CREATE TABLE boards (
            id INTEGER PRIMARY KEY,
            user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
            data TEXT NOT NULL
        );
        INSERT INTO users VALUES (1, 'user');
        """
    )
    old.execute("INSERT INTO boards VALUES (1, 1, ?)", (changed,))
    old.commit()
    old.close()

    db.migrate()
    demo.create()
    assert db.read_board(1) == changed
    response = client.post(
        "/api/login", json={"username": "user", "password": "password"}
    )
    assert response.json() == {"username": "user", "isAdmin": True}
    (summary,) = client.get("/api/boards").json()
    assert (summary["name"], summary["role"]) == ("My board", "owner")
    assert summary["cardCount"] == 8


def test_a_failed_upgrade_changes_nothing(database, monkeypatch):
    broken = "CREATE TABLE extra (id INTEGER); INSERT INTO missing VALUES (1);"
    monkeypatch.setattr(db, "MIGRATIONS", [*db.MIGRATIONS, broken])
    with pytest.raises(sqlite3.OperationalError):
        db.migrate()
    with db.connect() as connection:
        assert connection.execute("PRAGMA user_version").fetchone()[0] == 2
        assert not connection.execute(
            "SELECT 1 FROM sqlite_master WHERE name = 'extra'"
        ).fetchone()


def test_usernames_are_unique(database):
    with pytest.raises(sqlite3.IntegrityError):
        db.create_user("user", "hash")


def test_a_board_has_one_owner(database):
    other = db.create_user("other", "hash")
    with pytest.raises(sqlite3.IntegrityError):
        db.set_member(1, other, "owner")


def test_boards_need_a_real_user(database):
    with pytest.raises(sqlite3.IntegrityError):
        db.create_board(99, "Orphan", "{}")
    assert len(db.list_boards(1)) == 1


def test_refuses_an_outdated_write(database):
    assert not write("{}", replaces="something else", changes=["never happened"])
    assert json.loads(db.read_board(1)) == DEMO_BOARD
    assert db.list_activity(1, 10) == []


def test_failed_changes_are_rolled_back(database):
    with pytest.raises(RuntimeError), db.connect() as connection:
        connection.execute("UPDATE boards SET data = '{}'")
        raise RuntimeError
    assert json.loads(db.read_board(1)) == DEMO_BOARD


def test_deleting_a_board_deletes_everything_on_it(database):
    write(json.dumps(DEMO_BOARD), changes=["changed"])
    db.create_comment(1, "card-1", 1, "Hello")
    db.delete_board(1)
    with db.connect() as connection:
        for table in ("members", "comments", "activity"):
            count = connection.execute(f"SELECT count(*) FROM {table}").fetchone()[0]
            assert count == 0, table
