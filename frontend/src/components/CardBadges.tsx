import clsx from "clsx";
import { formatDate } from "@/lib/format";
import type { Card, Priority } from "@/lib/kanban";

const badgeClass = "rounded-full px-2 py-0.5 text-xs font-semibold break-all";

const priorityClass: Record<Priority, string> = {
  high: "bg-red-50 text-red-700",
  medium: "bg-[rgba(236,173,10,0.2)] text-[var(--navy-dark)]",
  low: "bg-[var(--surface)] text-[var(--navy-dark)]",
};

type CardBadgesProps = { card: Card; isOverdue: boolean };

export const CardBadges = ({ card, isOverdue }: CardBadgesProps) => {
  const { priority, dueDate, assignee, labels, checklist } = card;
  if (!priority && !dueDate && !assignee && !labels.length && !checklist.length) {
    return null;
  }

  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {priority && (
        <span className={clsx(badgeClass, priorityClass[priority])}>
          {priority[0].toUpperCase() + priority.slice(1)}
        </span>
      )}
      {dueDate && (
        <span
          className={clsx(
            badgeClass,
            isOverdue ? "bg-red-700 text-white" : "bg-[var(--surface)]"
          )}
        >
          {isOverdue ? "Overdue" : "Due"} {formatDate(dueDate)}
        </span>
      )}
      {labels.map((label) => (
        <span
          key={label}
          className={clsx(badgeClass, "bg-[rgba(32,157,215,0.15)]")}
        >
          {label}
        </span>
      ))}
      {checklist.length > 0 && (
        <span className={clsx(badgeClass, "bg-[var(--surface)]")}>
          {checklist.filter((item) => item.done).length}/{checklist.length} steps
        </span>
      )}
      {assignee && (
        <span
          className={clsx(
            badgeClass,
            "bg-[rgba(117,57,145,0.12)] text-[var(--secondary-purple)]"
          )}
        >
          {assignee}
        </span>
      )}
    </div>
  );
};
