"""The account and board that a new database starts with."""

from pathlib import Path

from app import auth, db

BOARD_PATH = Path(__file__).parent / "demo_board.json"
USERNAME = "user"
PASSWORD = "password"


def create() -> None:
    """Add the demo admin and board, if there are no users yet.

    Databases from before accounts existed have the user, but without a password.
    """
    user = db.find_user(USERNAME)
    if user and user["password_hash"] == "":
        db.set_password(user["id"], auth.hash_password(PASSWORD))
        db.set_admin(user["id"], True)
    elif not db.list_users():
        user_id = db.create_user(USERNAME, auth.hash_password(PASSWORD), is_admin=True)
        board = BOARD_PATH.read_text(encoding="utf-8")
        db.create_board(user_id, "Demo project", board)
