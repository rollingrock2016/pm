# Database

The app uses one SQLite file, accessed through Python's built-in `sqlite3` module. The full schema is in [schema.json](schema.json).

## Tables

**users** - one row per user.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INTEGER | Primary key |
| `username` | TEXT | Unique |

**boards** - one row per board.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INTEGER | Primary key |
| `user_id` | INTEGER | The owner, from `users.id`. Unique, so each user has one board |
| `data` | TEXT | The whole board as JSON |

There is no password column, because the MVP login is hardcoded.

## Board JSON

`boards.data` uses the same format as the frontend's `BoardData` type:

```json
{
  "columns": [
    { "id": "col-backlog", "title": "Backlog", "cardIds": ["card-1"] }
  ],
  "cards": {
    "card-1": { "id": "card-1", "title": "Align roadmap themes", "details": "Draft quarterly themes." }
  }
}
```

This is shortened; a real board always has all five columns.

- A column's `cardIds` sets which cards it holds, and their order.
- Column titles can change. Column ids and order cannot.
- Every card is in exactly one column, and its key in `cards` matches its `id`.

SQLite does not check these rules; the backend enforces them.

## Why JSON

The app always reads and saves a whole board, and sends a whole board to the AI. Storing it as one value avoids translating between tables and JSON. The cost is that SQL cannot easily search across cards, and that a save based on an outdated board must be refused, as it would undo the newer one. Neither matters for one user on one machine.

## Creation and storage

- On startup, the backend creates the file and tables if they don't exist, then adds the user `user` with the demo board if that user doesn't exist. Existing data is never changed.
- In the container, the file is `/app/data/pm.db`, on a Docker volume named `pm-data`. It survives restarts and rebuilds. Deleting the volume resets the board.

## Future changes

- **More users:** add rows to `users`, and a password hash column for real logins.
- **Several boards per user:** remove the unique rule on `boards.user_id`.
