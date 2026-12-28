import { useCallback } from "react";
import { Dialog } from "@/components/Dialog";
import { ErrorText } from "@/components/ErrorText";
import { getActivity } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { useLoad } from "@/lib/useLoad";

type ActivityDialogProps = { boardId: number; onClose: () => void };

export const ActivityDialog = ({ boardId, onClose }: ActivityDialogProps) => {
  const fetchActivity = useCallback(() => getActivity(boardId), [boardId]);
  const { data: activity, error } = useLoad(fetchActivity);

  return (
    <Dialog title="Activity" onClose={onClose}>
      <ErrorText message={error} />
      {activity?.length === 0 && (
        <p className="text-sm text-[var(--gray-text)]">
          Nothing yet. Changes to the board are listed here.
        </p>
      )}
      <ul className="space-y-4">
        {activity?.map(({ id, username, byAi, text, createdAt }) => (
          <li key={id} className="text-sm">
            <p className="break-words">
              <span className="font-semibold">
                {username ?? "Deleted user"}
                {byAi && " (AI)"}
              </span>{" "}
              {text}
            </p>
            <p className="mt-0.5 text-xs text-[var(--gray-text)]">
              {formatTime(createdAt)}
            </p>
          </li>
        ))}
      </ul>
    </Dialog>
  );
};
