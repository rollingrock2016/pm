import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { CardBadges } from "@/components/CardBadges";
import type { Card } from "@/lib/kanban";
import { quietButtonClass } from "@/lib/styles";

type KanbanCardProps = {
  card: Card;
  isOverdue: boolean;
  canEdit: boolean;
  onOpen: () => void;
  onDelete: () => void;
};

export const KanbanCard = ({
  card,
  isOverdue,
  canEdit,
  onOpen,
  onDelete,
}: KanbanCardProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    disabled: !canEdit,
    // Not the default of "button", as the card contains buttons.
    attributes: { role: "group" },
  });

  return (
    <article
      ref={(node) => {
        setNodeRef(node);
        // Without this, pressing Space on a button in the card would drag it.
        setActivatorNodeRef(node);
      }}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={clsx(
        "rounded-2xl border border-transparent bg-white px-4 py-4 shadow-[0_12px_24px_rgba(3,33,71,0.08)]",
        "transition-all duration-150",
        isDragging && "opacity-60 shadow-[0_18px_32px_rgba(3,33,71,0.16)]"
      )}
      {...(canEdit && attributes)}
      {...listeners}
      data-testid={`card-${card.id}`}
    >
      <h4 className="font-display text-base font-semibold break-words text-[var(--navy-dark)]">
        {card.title}
      </h4>
      <p className="mt-2 line-clamp-6 text-sm leading-6 break-words whitespace-pre-line text-[var(--gray-text)]">
        {card.details || "No details yet."}
      </p>
      <CardBadges card={card} isOverdue={isOverdue} />
      <div className="-mb-2 mt-2 flex justify-end">
        <button
          type="button"
          onClick={onOpen}
          className={quietButtonClass}
          aria-label={`${canEdit ? "Edit" : "Open"} ${card.title}`}
        >
          {canEdit ? "Edit" : "Open"}
        </button>
        {canEdit && (
          <button
            type="button"
            onClick={onDelete}
            className={quietButtonClass}
            aria-label={`Delete ${card.title}`}
          >
            Remove
          </button>
        )}
      </div>
    </article>
  );
};
