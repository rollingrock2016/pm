import json
import sqlite3

import pytest

from app import db

DEMO_BOARD = json.loads(db.DEMO_BOARD_PATH.read_text(encoding="utf-8"))


def test_init_creates_the_database_with_the_demo_board():
    assert not db.DB_PATH.exists()
    db.init()
    assert json.loads(db.read_board("user")) == DEMO_BOARD


def test_init_leaves_existing_data_alone():
    db.init()
    assert db.write_board("user", '{"changed": true}', db.read_board("user"))
    db.init()
    assert db.read_board("user") == '{"changed": true}'
    with db.connect() as connection:
        assert connection.execute("SELECT count(*) FROM users").fetchone() == (1,)


def test_users_have_separate_boards():
    db.init()
    db.create_user("second", "{}")
    assert db.write_board("second", '{"mine": true}', db.read_board("second"))
    assert json.loads(db.read_board("user")) == DEMO_BOARD
    assert db.read_board("second") == '{"mine": true}'


def test_usernames_are_unique():
    db.init()
    with pytest.raises(sqlite3.IntegrityError):
        db.create_user("user", "{}")


def test_boards_need_a_real_user():
    db.init()
    with pytest.raises(sqlite3.IntegrityError), db.connect() as connection:
        connection.execute("INSERT INTO boards (user_id, data) VALUES (99, '{}')")


def test_failed_changes_are_rolled_back():
    db.init()
    with pytest.raises(RuntimeError), db.connect() as connection:
        connection.execute("UPDATE boards SET data = '{}'")
        raise RuntimeError
    assert json.loads(db.read_board("user")) == DEMO_BOARD
