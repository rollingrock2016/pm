import { useState, type FormEvent } from "react";
import { ErrorText } from "@/components/ErrorText";
import {
  createBoard,
  deleteBoard,
  getBoards,
  getTasks,
  type BoardSummary,
} from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";
import { getToday } from "@/lib/kanban";
import {
  inputClass,
  panelClass,
  primaryButtonClass,
  quietButtonClass,
} from "@/lib/styles";
import { useLoad } from "@/lib/useLoad";
import { useSubmit } from "@/lib/useSubmit";

const NewBoardForm = () => {
  const [name, setName] = useState("");
  const { error, isBusy, submit } = useSubmit();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(async () => {
      const board = await createBoard(name);
      window.location.hash = `#/boards/${board.id}`;
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex gap-3">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="New board name"
          aria-label="New board name"
          className={`min-w-0 flex-1 ${inputClass}`}
          maxLength={80}
          required
        />
        <button type="submit" disabled={isBusy} className={primaryButtonClass}>
          Create board
        </button>
      </div>
      <ErrorText message={error} />
    </form>
  );
};

type BoardTileProps = {
  board: BoardSummary;
  today: string;
  onDelete: () => void;
};

const BoardTile = ({ board, today, onDelete }: BoardTileProps) => {
  const overdue = board.dueDates.filter((date) => date < today).length;
  const percent =
    board.cardCount && Math.round((board.doneCount / board.cardCount) * 100);

  return (
    <li
      data-testid={`board-${board.id}`}
      className={`relative flex flex-col gap-4 transition hover:border-[var(--primary-blue)] ${panelClass}`}
    >
      <div>
        <a
          href={`#/boards/${board.id}`}
          // The whole tile is the link, except for the button.
          className="font-display text-lg font-semibold break-words after:absolute after:inset-0"
        >
          {board.name}
        </a>
        <p className="mt-1 text-xs text-[var(--gray-text)]">
          {board.role === "owner"
            ? "Your board"
            : `Shared by ${board.owner}, as ${board.role}`}
        </p>
      </div>
      <div>
        <div className="flex justify-between text-sm">
          <span>
            {board.doneCount} of {board.cardCount} done
          </span>
          {overdue > 0 && (
            <span className="font-semibold text-red-700">{overdue} overdue</span>
          )}
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface)]">
          <div
            className="h-full rounded-full bg-[var(--primary-blue)]"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between text-xs text-[var(--gray-text)]">
        <span>Changed {formatTime(board.updatedAt)}</span>
        {board.role === "owner" && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${board.name}`}
            className={`relative ${quietButtonClass}`}
          >
            Delete
          </button>
        )}
      </div>
    </li>
  );
};

export const Dashboard = () => {
  const boards = useLoad(getBoards);
  const tasks = useLoad(getTasks);
  const { error, submit } = useSubmit();
  const today = getToday();

  const handleDelete = (board: BoardSummary) => {
    if (
      window.confirm(
        `Delete "${board.name}" and everything on it, for everyone? This cannot be undone.`
      )
    ) {
      submit(async () => {
        await deleteBoard(board.id);
        await Promise.all([boards.reload(), tasks.reload()]);
      });
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold">Boards</h1>
          <div className="w-full max-w-md">
            <NewBoardForm />
          </div>
        </div>
        <ErrorText message={boards.error || error} />
        {boards.data?.length === 0 && (
          <p className="rounded-3xl border border-dashed border-[var(--stroke)] p-10 text-center text-sm text-[var(--gray-text)]">
            You have no boards yet. Create one above, or ask someone to share theirs.
          </p>
        )}
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {boards.data?.map((board) => (
            <BoardTile
              key={board.id}
              board={board}
              today={today}
              onDelete={() => handleDelete(board)}
            />
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold">Assigned to you</h2>
        <ErrorText message={tasks.error} />
        {tasks.data?.length === 0 && (
          <p className="text-sm text-[var(--gray-text)]">
            Nothing at the moment. Cards that are assigned to you, on any board, are
            listed here until they are done.
          </p>
        )}
        {!!tasks.data?.length && (
          <ul className={`divide-y divide-[var(--stroke)] ${panelClass}`}>
            {tasks.data.map(({ boardId, boardName, columnTitle, card }) => (
              <li
                key={`${boardId} ${card.id}`}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0"
              >
                <a
                  href={`#/boards/${boardId}`}
                  className="font-semibold break-words text-[var(--primary-blue)] hover:underline"
                >
                  {card.title}
                </a>
                <span className="flex gap-4 text-xs text-[var(--gray-text)]">
                  <span>
                    {boardName}, {columnTitle}
                  </span>
                  {card.dueDate && (
                    <span
                      className={
                        card.dueDate < today ? "font-semibold text-red-700" : ""
                      }
                    >
                      Due {formatDate(card.dueDate)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
};
