import { useCallback, useState, type FormEvent } from "react";
import { ErrorText } from "@/components/ErrorText";
import {
  addComment,
  deleteComment,
  getComments,
  type BoardDetails,
  type User,
} from "@/lib/api";
import { formatTime } from "@/lib/format";
import { inputClass, primaryButtonClass, quietButtonClass } from "@/lib/styles";
import { useLoad } from "@/lib/useLoad";
import { useSubmit } from "@/lib/useSubmit";

type CommentsProps = { details: BoardDetails; cardId: string; user: User };

export const Comments = ({ details, cardId, user }: CommentsProps) => {
  const { id: boardId, role } = details;
  const fetchComments = useCallback(
    () => getComments(boardId, cardId),
    [boardId, cardId]
  );
  const { data: comments, error: loadError, reload } = useLoad(fetchComments);
  const { error, isBusy, submit } = useSubmit();
  const [draft, setDraft] = useState("");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) {
      return;
    }
    submit(async () => {
      await addComment(boardId, cardId, draft);
      setDraft("");
      await reload();
    });
  };

  const handleDelete = (commentId: number) =>
    submit(async () => {
      await deleteComment(boardId, commentId);
      await reload();
    });

  return (
    <section className="mt-8 space-y-4 border-t border-[var(--stroke)] pt-6">
      <h3 className="font-display text-lg font-semibold">Comments</h3>
      <ErrorText message={loadError || error} />
      {comments?.length === 0 && (
        <p className="text-sm text-[var(--gray-text)]">No comments yet.</p>
      )}
      <ul className="space-y-4">
        {comments?.map(({ id, username, body, createdAt }) => (
          <li key={id} className="text-sm">
            <div className="flex items-center gap-2">
              <span className="font-semibold">{username ?? "Deleted user"}</span>
              <span className="text-xs text-[var(--gray-text)]">
                {formatTime(createdAt)}
              </span>
              {(role === "owner" ||
                (role === "editor" && username === user.username)) && (
                <button
                  type="button"
                  onClick={() => handleDelete(id)}
                  disabled={isBusy}
                  aria-label={`Delete the comment "${body}"`}
                  className={`ml-auto ${quietButtonClass}`}
                >
                  Delete
                </button>
              )}
            </div>
            <p className="mt-1 break-words whitespace-pre-line">{body}</p>
          </li>
        ))}
      </ul>
      {role !== "viewer" && (
        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Add a comment"
            aria-label="Add a comment"
            rows={2}
            maxLength={2000}
            className={`w-full resize-y ${inputClass}`}
          />
          <button
            type="submit"
            disabled={isBusy || !draft.trim()}
            className={primaryButtonClass}
          >
            Comment
          </button>
        </form>
      )}
    </section>
  );
};
