# Database

The app uses one SQLite file, accessed through Python's built-in `sqlite3` module. All the SQL is in [db.py](../backend/app/db.py), and the format of a board is in [schema.json](schema.json).

## Tables

**users**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INTEGER | Primary key |
| `username` | TEXT | Unique, in lowercase |
| `password_hash` | TEXT | A salt and a scrypt hash. Empty matches no password |
| `is_admin` | INTEGER | 1 for those who can manage users |

**sessions** - one row per login.

| Column | Type | Notes |
| --- | --- | --- |
| `token_hash` | TEXT | Primary key. The SHA-256 of the value in the cookie |
| `user_id` | INTEGER | Who is logged in |
| `expires_at` | INTEGER | Unix time, 7 days after login |

**boards**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INTEGER | Primary key |
| `name` | TEXT | |
| `data` | TEXT | The columns and cards, as JSON |
| `updated_at` | TEXT | When `data` was last saved, in UTC |

**members** - who can see each board.

| Column | Type | Notes |
| --- | --- | --- |
| `board_id`, `user_id` | INTEGER | Together, the primary key |
| `role` | TEXT | `owner`, `editor`, or `viewer`. An index allows one owner per board |

**comments** - on cards.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INTEGER | Primary key |
| `board_id` | INTEGER | |
| `card_id` | TEXT | A card in the board's JSON, so SQLite cannot check it |
| `user_id` | INTEGER | The author. Null once their account is deleted |
| `body`, `created_at` | TEXT | |

**activity** - what changed on each board.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INTEGER | Primary key |
| `board_id` | INTEGER | |
| `user_id` | INTEGER | Who made the change. Null once their account is deleted |
| `by_ai` | INTEGER | 1 if the AI made it, when that user asked |
| `text`, `created_at` | TEXT | Such as `deleted "Plan launch"` |

Deleting a board deletes its members, comments, and activity. Deleting a user deletes the boards they own.

## Board JSON

`boards.data` uses the same format as the website's `BoardData` type:

```json
{
  "columns": [
    { "id": "col-backlog", "title": "Backlog", "cardIds": ["card-1"] }
  ],
  "cards": {
    "card-1": {
      "id": "card-1",
      "title": "Align roadmap themes",
      "details": "Draft quarterly themes.",
      "priority": "high",
      "dueDate": "2027-01-31",
      "assignee": "user",
      "labels": ["Strategy"],
      "checklist": [{ "text": "Draft", "done": true }]
    }
  }
}
```

This is shortened; a real board always has all five columns.

- A column's `cardIds` sets which cards it holds, and their order.
- Column titles can change. Column ids and order cannot.
- Every card is in exactly one column, and its key in `cards` matches its `id`.
- `priority` is `low`, `medium`, `high`, or null. `dueDate` and `assignee` can be null.
- An assignee is a member of the board. Removing a member unassigns their cards.
- Cards saved by older versions have only an id, title, and details. The backend fills in the rest when it loads them.

SQLite does not check these rules; the backend enforces them.

## Why JSON

The app always reads and saves a whole board, and sends a whole board to the AI. Storing it as one value avoids translating between tables and JSON. The costs are that listing a user's tasks reads all of their boards, and that a save based on an outdated board must be refused, as it would undo the newer one.

Comments and activity are not part of the JSON, so adding one does not conflict with someone else's save, and they are not sent to the AI.

## Creation and upgrades

- `MIGRATIONS` in `db.py` holds one script per version of the database, and SQLite's `user_version` records which have run. On startup, the backend runs the rest. Each either works completely or changes nothing.
- To change the tables, add a script to the end of the list. Never edit one that has been released.
- A database from the single-user version keeps its board, named "My board", and `user` keeps the password `password`.
- If there are no users, the backend adds `user`, an admin, with the demo board.
- In the container, the file is `/app/data/pm.db`, on a Docker volume named `pm-data`. It survives restarts and rebuilds. Deleting the volume deletes every account and board.
