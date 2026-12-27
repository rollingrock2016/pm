import sqlite3
from contextlib import contextmanager
from pathlib import Path

DB_PATH = Path(__file__).parents[2] / "data" / "pm.db"
DEMO_BOARD_PATH = Path(__file__).parent / "demo_board.json"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS boards (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
    data TEXT NOT NULL
);
"""


@contextmanager
def connect():
    """Open a connection that commits on success and rolls back on an error."""
    connection = sqlite3.connect(DB_PATH)
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        with connection:
            yield connection
    finally:
        connection.close()


def create_user(username: str, board: str) -> None:
    with connect() as connection:
        cursor = connection.execute(
            "INSERT INTO users (username) VALUES (?)", (username,)
        )
        connection.execute(
            "INSERT INTO boards (user_id, data) VALUES (?, ?)",
            (cursor.lastrowid, board),
        )


def init() -> None:
    """Create the database and demo user, if they don't already exist."""
    DB_PATH.parent.mkdir(exist_ok=True)
    with connect() as connection:
        connection.executescript(SCHEMA)
        exists = connection.execute(
            "SELECT 1 FROM users WHERE username = 'user'"
        ).fetchone()
    if not exists:
        create_user("user", DEMO_BOARD_PATH.read_text(encoding="utf-8"))


def read_board(username: str) -> str:
    with connect() as connection:
        (data,) = connection.execute(
            "SELECT data FROM boards JOIN users ON users.id = user_id"
            " WHERE username = ?",
            (username,),
        ).fetchone()
    return data


def write_board(username: str, board: str, replaces: str) -> bool:
    """Save the board, unless the saved one is no longer the one it replaces."""
    with connect() as connection:
        cursor = connection.execute(
            "UPDATE boards SET data = ?"
            " WHERE user_id = (SELECT id FROM users WHERE username = ?) AND data = ?",
            (board, username, replaces),
        )
    return cursor.rowcount == 1
