import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import { CardForm } from "@/components/CardForm";
import type { Card } from "@/lib/kanban";

type KanbanCardProps = {
  card: Card;
  onEdit: (cardId: string, title: string, details: string) => void;
  onDelete: (cardId: string) => void;
};

const actionClass =
  "rounded-full border border-transparent px-2 py-1 text-xs font-semibold text-[var(--gray-text)] transition hover:border-[var(--stroke)] hover:text-[var(--navy-dark)]";

export const KanbanCard = ({ card, onEdit, onDelete }: KanbanCardProps) => {
  // The card as it was when editing began. If it changes meanwhile, as when the
  // AI edits it, the form closes, so saving cannot undo that change.
  const [editedCard, setEditedCard] = useState<Card | null>(null);
  if (
    editedCard &&
    (editedCard.title !== card.title || editedCard.details !== card.details)
  ) {
    setEditedCard(null);
  }
  const isEditing = editedCard !== null;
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
    disabled: isEditing,
    // Not the default of "button", as the card contains buttons.
    attributes: { role: "group" },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  if (isEditing) {
    return (
      <article
        ref={setNodeRef}
        style={style}
        className="rounded-2xl bg-white px-4 py-4 shadow-[0_12px_24px_rgba(3,33,71,0.08)]"
        data-testid={`card-${card.id}`}
      >
        <CardForm
          initialTitle={card.title}
          initialDetails={card.details}
          submitLabel="Save"
          onSubmit={(title, details) => {
            onEdit(card.id, title, details);
            setEditedCard(null);
          }}
          onCancel={() => setEditedCard(null)}
        />
      </article>
    );
  }

  return (
    <article
      ref={(node) => {
        setNodeRef(node);
        // Without this, pressing Space on a button in the card would drag it.
        setActivatorNodeRef(node);
      }}
      style={style}
      className={clsx(
        "rounded-2xl border border-transparent bg-white px-4 py-4 shadow-[0_12px_24px_rgba(3,33,71,0.08)]",
        "transition-all duration-150",
        isDragging && "opacity-60 shadow-[0_18px_32px_rgba(3,33,71,0.16)]"
      )}
      {...attributes}
      {...listeners}
      data-testid={`card-${card.id}`}
    >
      <h4 className="font-display text-base font-semibold break-words text-[var(--navy-dark)]">
        {card.title}
      </h4>
      <p className="mt-2 text-sm leading-6 break-words text-[var(--gray-text)]">
        {card.details || "No details yet."}
      </p>
      <div className="-mb-2 mt-2 flex justify-end">
        <button
          type="button"
          onClick={() => setEditedCard(card)}
          className={actionClass}
          aria-label={`Edit ${card.title}`}
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => onDelete(card.id)}
          className={actionClass}
          aria-label={`Delete ${card.title}`}
        >
          Remove
        </button>
      </div>
    </article>
  );
};
