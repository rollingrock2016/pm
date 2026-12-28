import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path

DB_PATH = Path(__file__).parents[2] / "data" / "pm.db"

# Each script upgrades the database by one version, and never changes once released.
# The first uses IF NOT EXISTS, as databases made before versions already have it.
MIGRATIONS = [
    """
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        username TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS boards (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
        data TEXT NOT NULL
    );
    """,
    """
    -- An empty hash matches no password.
    ALTER TABLE users ADD COLUMN password_hash TEXT NOT NULL DEFAULT '';
    ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;

    ALTER TABLE boards RENAME TO old_boards;
    CREATE TABLE boards (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
    );
    CREATE TABLE members (
        board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('owner', 'editor', 'viewer')),
        PRIMARY KEY (board_id, user_id)
    );
    CREATE INDEX members_user ON members(user_id);
    CREATE UNIQUE INDEX members_owner ON members(board_id) WHERE role = 'owner';
    INSERT INTO boards (id, name, data) SELECT id, 'My board', data FROM old_boards;
    INSERT INTO members (board_id, user_id, role)
        SELECT id, user_id, 'owner' FROM old_boards;
    DROP TABLE old_boards;

    CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
    );
    CREATE TABLE comments (
        id INTEGER PRIMARY KEY,
        board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
        card_id TEXT NOT NULL,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        body TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
    );
    CREATE INDEX comments_card ON comments(board_id, card_id);
    CREATE TABLE activity (
        id INTEGER PRIMARY KEY,
        board_id INTEGER NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        by_ai INTEGER NOT NULL,
        text TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
    );
    CREATE INDEX activity_board ON activity(board_id);
    """,
]


@contextmanager
def connect():
    """Open a connection that commits on success and rolls back on an error."""
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    try:
        connection.execute("PRAGMA foreign_keys = ON")
        with connection:
            yield connection
    finally:
        connection.close()


def migrate() -> None:
    """Create the database, or upgrade it to the latest version."""
    DB_PATH.parent.mkdir(exist_ok=True)
    with connect() as connection:
        (version,) = connection.execute("PRAGMA user_version").fetchone()
        for number, script in enumerate(MIGRATIONS[version:], start=version + 1):
            connection.executescript(
                f"BEGIN; {script}; PRAGMA user_version = {number}; COMMIT;"
            )


# Users


def create_user(username: str, password_hash: str, is_admin: bool = False) -> int:
    """Raises an IntegrityError if the username is taken."""
    with connect() as connection:
        return connection.execute(
            "INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, ?)",
            (username, password_hash, is_admin),
        ).lastrowid


def find_user(username: str) -> sqlite3.Row | None:
    with connect() as connection:
        return connection.execute(
            "SELECT * FROM users WHERE username = ?", (username,)
        ).fetchone()


def list_users() -> list[sqlite3.Row]:
    with connect() as connection:
        return connection.execute(
            "SELECT username, is_admin, count(board_id) AS board_count"
            " FROM users LEFT JOIN members ON user_id = id AND role = 'owner'"
            " GROUP BY id ORDER BY username"
        ).fetchall()


def set_password(user_id: int, password_hash: str) -> None:
    """Change the password, and log the user out everywhere."""
    with connect() as connection:
        connection.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?", (password_hash, user_id)
        )
        connection.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))


def set_admin(user_id: int, is_admin: bool) -> None:
    with connect() as connection:
        connection.execute(
            "UPDATE users SET is_admin = ? WHERE id = ?", (is_admin, user_id)
        )


def delete_user(user_id: int) -> None:
    """Delete the user and the boards they own, and unassign them everywhere else."""
    with connect() as connection:
        connection.execute("BEGIN IMMEDIATE")
        connection.execute(
            "DELETE FROM boards WHERE id IN"
            " (SELECT board_id FROM members WHERE user_id = ? AND role = 'owner')",
            (user_id,),
        )
        for (board_id,) in connection.execute(
            "SELECT board_id FROM members WHERE user_id = ?", (user_id,)
        ).fetchall():
            _unassign(connection, board_id, user_id)
        connection.execute("DELETE FROM users WHERE id = ?", (user_id,))


# Sessions


def create_session(token_hash: str, user_id: int, now: int, expires_at: int) -> None:
    with connect() as connection:
        connection.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
        connection.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            (token_hash, user_id, expires_at),
        )


def find_session_user(token_hash: str, now: int) -> sqlite3.Row | None:
    with connect() as connection:
        return connection.execute(
            "SELECT users.* FROM sessions JOIN users ON users.id = user_id"
            " WHERE token_hash = ? AND expires_at > ?",
            (token_hash, now),
        ).fetchone()


def delete_session(token_hash: str) -> None:
    with connect() as connection:
        connection.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))


# Boards


def create_board(owner_id: int, name: str, data: str) -> int:
    with connect() as connection:
        board_id = connection.execute(
            "INSERT INTO boards (name, data) VALUES (?, ?)", (name, data)
        ).lastrowid
        connection.execute(
            "INSERT INTO members (board_id, user_id, role) VALUES (?, ?, 'owner')",
            (board_id, owner_id),
        )
    return board_id


def list_boards(user_id: int) -> list[sqlite3.Row]:
    """The boards a user can see, most recently changed first."""
    with connect() as connection:
        return connection.execute(
            "SELECT boards.*, mine.role, users.username AS owner"
            " FROM members AS mine"
            " JOIN boards ON boards.id = mine.board_id"
            " JOIN members AS owners"
            "   ON owners.board_id = boards.id AND owners.role = 'owner'"
            " JOIN users ON users.id = owners.user_id"
            " WHERE mine.user_id = ?"
            " ORDER BY updated_at DESC, boards.id DESC",
            (user_id,),
        ).fetchall()


def find_membership(board_id: int, user_id: int) -> sqlite3.Row | None:
    """The board's name and the user's role, if the user can see the board."""
    with connect() as connection:
        return connection.execute(
            "SELECT name, role FROM members JOIN boards ON boards.id = board_id"
            " WHERE board_id = ? AND user_id = ?",
            (board_id, user_id),
        ).fetchone()


def rename_board(board_id: int, name: str) -> None:
    with connect() as connection:
        connection.execute("UPDATE boards SET name = ? WHERE id = ?", (name, board_id))


def delete_board(board_id: int) -> None:
    with connect() as connection:
        connection.execute("DELETE FROM boards WHERE id = ?", (board_id,))


def read_board(board_id: int) -> str:
    with connect() as connection:
        (data,) = connection.execute(
            "SELECT data FROM boards WHERE id = ?", (board_id,)
        ).fetchone()
    return data


def write_board(
    board_id: int,
    data: str,
    replaces: str,
    user_id: int,
    changes: list[str],
    by_ai: bool = False,
) -> bool:
    """Save the board, unless the saved one is no longer the one it replaces.

    Also records the changes, and deletes the comments of deleted cards.
    """
    with connect() as connection:
        cursor = connection.execute(
            "UPDATE boards SET data = ?,"
            " updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')"
            " WHERE id = ? AND data = ?",
            (data, board_id, replaces),
        )
        if cursor.rowcount == 0:
            return False
        connection.execute(
            "DELETE FROM comments WHERE board_id = ? AND card_id NOT IN"
            " (SELECT key FROM json_each(?, '$.cards'))",
            (board_id, data),
        )
        connection.executemany(
            "INSERT INTO activity (board_id, user_id, by_ai, text) VALUES (?, ?, ?, ?)",
            [(board_id, user_id, by_ai, text) for text in changes],
        )
    return True


# Members


def list_members(board_id: int) -> list[sqlite3.Row]:
    """The owner, then everyone else by name."""
    with connect() as connection:
        return connection.execute(
            "SELECT username, role FROM members JOIN users ON users.id = user_id"
            " WHERE board_id = ? ORDER BY role != 'owner', username",
            (board_id,),
        ).fetchall()


def set_member(board_id: int, user_id: int, role: str) -> None:
    """Add a member, or change their role."""
    with connect() as connection:
        connection.execute(
            "INSERT INTO members (board_id, user_id, role) VALUES (?, ?, ?)"
            " ON CONFLICT (board_id, user_id) DO UPDATE SET role = excluded.role",
            (board_id, user_id, role),
        )


def remove_member(board_id: int, user_id: int) -> None:
    with connect() as connection:
        connection.execute("BEGIN IMMEDIATE")
        _unassign(connection, board_id, user_id)
        connection.execute(
            "DELETE FROM members WHERE board_id = ? AND user_id = ?",
            (board_id, user_id),
        )


def _unassign(connection: sqlite3.Connection, board_id: int, user_id: int) -> None:
    (data, username) = connection.execute(
        "SELECT data, username FROM boards, users WHERE boards.id = ? AND users.id = ?",
        (board_id, user_id),
    ).fetchone()
    board = json.loads(data)
    assigned = [c for c in board["cards"].values() if c.get("assignee") == username]
    if assigned:
        for card in assigned:
            card["assignee"] = None
        connection.execute(
            "UPDATE boards SET data = ? WHERE id = ?", (json.dumps(board), board_id)
        )


# Comments and activity


def list_comments(board_id: int, card_id: str) -> list[sqlite3.Row]:
    with connect() as connection:
        return connection.execute(
            "SELECT comments.id, username, body, created_at"
            " FROM comments LEFT JOIN users ON users.id = user_id"
            " WHERE board_id = ? AND card_id = ? ORDER BY comments.id",
            (board_id, card_id),
        ).fetchall()


def create_comment(board_id: int, card_id: str, user_id: int, body: str) -> None:
    with connect() as connection:
        connection.execute(
            "INSERT INTO comments (board_id, card_id, user_id, body)"
            " VALUES (?, ?, ?, ?)",
            (board_id, card_id, user_id, body),
        )


def delete_comment(board_id: int, comment_id: int, author_id: int | None) -> bool:
    """Delete a comment. If an author is given, only when it is theirs."""
    with connect() as connection:
        cursor = connection.execute(
            "DELETE FROM comments WHERE board_id = ? AND id = ?"
            " AND (? IS NULL OR user_id = ?)",
            (board_id, comment_id, author_id, author_id),
        )
    return cursor.rowcount == 1


def list_activity(board_id: int, limit: int) -> list[sqlite3.Row]:
    """The latest changes, newest first."""
    with connect() as connection:
        return connection.execute(
            "SELECT activity.id, username, by_ai, text, created_at"
            " FROM activity LEFT JOIN users ON users.id = user_id"
            " WHERE board_id = ? ORDER BY activity.id DESC LIMIT ?",
            (board_id, limit),
        ).fetchall()
