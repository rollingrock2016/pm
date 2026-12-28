import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCorners,
  pointerWithin,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import clsx from "clsx";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { KanbanColumn } from "@/components/KanbanColumn";
import {
  addCard,
  deleteCard,
  dropCard,
  filterColumns,
  findArrowTarget,
  findColumn,
  getToday,
  renameColumn,
  type BoardData,
  type Change,
  type Filter,
} from "@/lib/kanban";

// Finds nothing when the pointer is outside every column, so a drop there does
// nothing. closestCorners alone always finds something, however far away.
const detectPointerCollisions: CollisionDetection = (args) =>
  pointerWithin(args).length === 0 ? [] : closestCorners(args);

// An arrow key puts the card's top left corner on its target's.
const detectKeyboardCollisions: CollisionDetection = ({
  collisionRect,
  droppableContainers,
  droppableRects,
}) =>
  droppableContainers
    .flatMap(({ id }) => {
      const rect = droppableRects.get(id);
      return rect
        ? {
            id,
            distance: Math.hypot(
              rect.left - collisionRect.left,
              rect.top - collisionRect.top
            ),
          }
        : [];
    })
    .sort((a, b) => a.distance - b.distance);

// Keyboard drags have no pointer.
const detectCollisions: CollisionDetection = (args) =>
  args.pointerCoordinates
    ? detectPointerCollisions(args)
    : detectKeyboardCollisions(args);

type KanbanBoardProps = {
  board: BoardData;
  filter: Filter;
  canEdit: boolean;
  // While locked, the board cannot be used at all.
  isLocked: boolean;
  // Leaves room for the chat beside the board.
  isCompact: boolean;
  onChange: (change: Change) => void;
  onOpenCard: (cardId: string) => void;
  onDragChange: (isDragging: boolean) => void;
  onAddCard: () => void;
};

export const KanbanBoard = ({
  board,
  filter,
  canEdit,
  isLocked,
  isCompact,
  onChange,
  onOpenCard,
  onDragChange,
  onAddCard,
}: KanbanBoardProps) => {
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const today = getToday();
  const columns = filterColumns(board, filter, today);

  const moveByArrowKey: KeyboardCoordinateGetter = (event, { context }) => {
    if (!event.code.startsWith("Arrow")) {
      return;
    }
    event.preventDefault();
    const target =
      context.over &&
      findArrowTarget(columns, context.over.id as string, event.code);
    const rect = target && context.droppableRects.get(target);
    return rect ? { x: rect.left, y: rect.top } : undefined;
  };

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 6 },
    }),
    // A short press starts a drag, so a swipe still scrolls the page.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: moveByArrowKey,
    })
  );

  const setActiveCard = (cardId: string | null) => {
    setActiveCardId(cardId);
    onDragChange(cardId !== null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over, activatorEvent } = event;
    setActiveCard(null);

    if (!over || active.id === over.id) {
      return;
    }

    // A card whose middle is below the middle of the one it is dropped on goes
    // after it, so a card can be dropped at the end of a column. The arrow keys
    // line up the tops instead, so then it always goes before.
    const dragged = active.rect.current.translated;
    const isAfter =
      activatorEvent.type !== "keydown" &&
      !!dragged &&
      dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2;

    const overId = over.id as string;
    const overColumn = findColumn(columns, overId);
    if (overColumn) {
      onChange(dropCard(active.id as string, overId, overColumn.id, isAfter));
    }
  };

  const activeCard = activeCardId ? board.cards[activeCardId] : null;

  return (
    <DndContext
      id="kanban"
      sensors={sensors}
      collisionDetection={detectCollisions}
      onDragStart={(event) => setActiveCard(event.active.id as string)}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveCard(null)}
    >
      <section
        inert={isLocked}
        className={clsx(
          "grid transition-opacity",
          isCompact
            ? "gap-4 pb-8 lg:grid-cols-[repeat(5,minmax(220px,1fr))] lg:overflow-x-auto"
            : "gap-6 lg:grid-cols-5",
          isLocked && "opacity-60"
        )}
        data-testid="board"
      >
        {columns.map((column, index) => (
          <KanbanColumn
            key={column.id}
            column={column}
            cards={column.cardIds.map((cardId) => board.cards[cardId])}
            total={board.columns[index].cardIds.length}
            today={today}
            canEdit={canEdit}
            onRename={(title) => onChange(renameColumn(column.id, title))}
            onAddCard={(title, details) => {
              onChange(addCard(column.id, title, details));
              onAddCard();
            }}
            onOpenCard={onOpenCard}
            onDeleteCard={(cardId) => onChange(deleteCard(cardId))}
          />
        ))}
      </section>
      <DragOverlay>
        {activeCard ? (
          <div className="w-[260px]">
            <KanbanCardPreview card={activeCard} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};
