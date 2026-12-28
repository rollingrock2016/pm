import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { EditableTitle } from "@/components/EditableTitle";
import { KanbanCard } from "@/components/KanbanCard";
import { NewCardForm } from "@/components/NewCardForm";
import { isOverdue, type Card, type Column } from "@/lib/kanban";

type KanbanColumnProps = {
  // With only the cards to show.
  column: Column;
  cards: Card[];
  // How many cards it has, including those hidden by the filter.
  total: number;
  today: string;
  canEdit: boolean;
  onRename: (title: string) => void;
  onAddCard: (title: string, details: string) => void;
  onOpenCard: (cardId: string) => void;
  onDeleteCard: (cardId: string) => void;
};

export const KanbanColumn = ({
  column,
  cards,
  total,
  today,
  canEdit,
  onRename,
  onAddCard,
  onOpenCard,
  onDeleteCard,
}: KanbanColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const isFiltered = cards.length < total;

  return (
    <section
      ref={setNodeRef}
      className={clsx(
        "flex min-h-[520px] min-w-0 flex-col rounded-3xl border border-[var(--stroke)] bg-[var(--surface-strong)] p-4 shadow-[var(--shadow)] transition",
        isOver && "ring-2 ring-[var(--accent-yellow)]"
      )}
      data-testid={`column-${column.id}`}
    >
      <div className="flex items-center gap-3">
        <div className="h-2 w-10 rounded-full bg-[var(--accent-yellow)]" />
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
          {isFiltered && `${cards.length} of `}
          {total} {total === 1 ? "card" : "cards"}
        </span>
      </div>
      <EditableTitle
        title={column.title}
        label="Column title"
        canEdit={canEdit}
        onRename={onRename}
        className="mt-3 text-lg"
      />
      <div className="mt-4 flex flex-1 flex-col gap-3">
        <SortableContext items={column.cardIds} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <KanbanCard
              key={card.id}
              card={card}
              isOverdue={isOverdue(column.id, card, today)}
              canEdit={canEdit}
              onOpen={() => onOpenCard(card.id)}
              onDelete={() => onDeleteCard(card.id)}
            />
          ))}
        </SortableContext>
        {cards.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-[var(--stroke)] px-3 py-6 text-center text-xs font-semibold uppercase tracking-[0.2em] text-[var(--gray-text)]">
            {isFiltered ? "No matching cards" : canEdit ? "Drop a card here" : "No cards"}
          </div>
        )}
      </div>
      {canEdit && <NewCardForm onAdd={onAddCard} />}
    </section>
  );
};
