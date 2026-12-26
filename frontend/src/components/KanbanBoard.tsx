"use client";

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
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import clsx from "clsx";
import { ChatSidebar } from "@/components/ChatSidebar";
import { KanbanColumn } from "@/components/KanbanColumn";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { PageMessage } from "@/components/PageMessage";
import { ApiError, sendChat, type ChatMessage } from "@/lib/api";
import { createId, findArrowTarget, moveCard } from "@/lib/kanban";
import { useBoard } from "@/lib/useBoard";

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
  onLogout: () => void;
  onSessionExpired: () => void;
};

export const KanbanBoard = ({ onLogout, onSessionExpired }: KanbanBoardProps) => {
  const {
    board,
    error,
    isReloading,
    updateBoard,
    waitForSaves,
    showSavedBoard,
  } = useBoard(onSessionExpired);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isAiWorking, setIsAiWorking] = useState(false);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);

  const moveByArrowKey: KeyboardCoordinateGetter = (event, { context }) => {
    if (!event.code.startsWith("Arrow")) {
      return;
    }
    event.preventDefault();
    const target =
      board &&
      context.over &&
      findArrowTarget(board.columns, context.over.id as string, event.code);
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

  if (!board) {
    return error ? (
      <PageMessage isError message="Could not load your board. Refresh to try again." />
    ) : (
      <PageMessage message="Loading..." />
    );
  }

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over, activatorEvent } = event;
    setActiveCardId(null);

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

    updateBoard({
      ...board,
      columns: moveCard(
        board.columns,
        active.id as string,
        over.id as string,
        isAfter
      ),
    });
  };

  const handleRenameColumn = (columnId: string, title: string) => {
    updateBoard({
      ...board,
      columns: board.columns.map((column) =>
        column.id === columnId ? { ...column, title } : column
      ),
    });
  };

  const handleAddCard = (columnId: string, title: string, details: string) => {
    const id = createId("card");
    updateBoard({
      cards: {
        ...board.cards,
        [id]: { id, title, details: details || "No details yet." },
      },
      columns: board.columns.map((column) =>
        column.id === columnId
          ? { ...column, cardIds: [...column.cardIds, id] }
          : column
      ),
    });
  };

  const handleEditCard = (id: string, title: string, details: string) => {
    updateBoard({
      ...board,
      cards: { ...board.cards, [id]: { id, title, details } },
    });
  };

  const handleDeleteCard = (columnId: string, cardId: string) => {
    updateBoard({
      cards: Object.fromEntries(
        Object.entries(board.cards).filter(([id]) => id !== cardId)
      ),
      columns: board.columns.map((column) =>
        column.id === columnId
          ? {
              ...column,
              cardIds: column.cardIds.filter((id) => id !== cardId),
            }
          : column
      ),
    });
  };

  // The board is locked meanwhile, so neither side overwrites the other.
  const handleChat = async (message: string, history: ChatMessage[]) => {
    setIsAiWorking(true);
    try {
      if (!(await waitForSaves())) {
        throw new ApiError(
          "Your last change could not be saved, so the message was not sent."
        );
      }
      const response = await sendChat(message, history);
      if (!response) {
        onSessionExpired();
        return null;
      }
      if (response.board) {
        showSavedBoard(response.board);
      }
      return response.reply;
    } finally {
      setIsAiWorking(false);
    }
  };

  const handleLogout = async () => {
    if (await waitForSaves()) {
      onLogout();
    }
  };

  const isLocked = isAiWorking || isReloading;
  const activeCard = activeCardId ? board.cards[activeCardId] : null;

  return (
    <>
      <div
        className={clsx(
          "relative overflow-hidden",
          isChatOpen && "pb-[55dvh] lg:pb-0 lg:pr-[380px]"
        )}
      >
        <div className="pointer-events-none absolute left-0 top-0 h-[420px] w-[420px] -translate-x-1/3 -translate-y-1/3 rounded-full bg-[radial-gradient(circle,_rgba(32,157,215,0.25)_0%,_rgba(32,157,215,0.05)_55%,_transparent_70%)]" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-[520px] w-[520px] translate-x-1/4 translate-y-1/4 rounded-full bg-[radial-gradient(circle,_rgba(117,57,145,0.18)_0%,_rgba(117,57,145,0.05)_55%,_transparent_75%)]" />

        <main className="relative mx-auto flex min-h-screen max-w-[1500px] flex-col gap-10 px-6 pb-16 pt-12">
          <header className="flex flex-col gap-6 rounded-[32px] border border-[var(--stroke)] bg-white/80 p-8 shadow-[var(--shadow)] backdrop-blur">
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div className="min-w-0 flex-1 basis-64">
                <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[var(--gray-text)]">
                  Single Board Kanban
                </p>
                <h1 className="mt-3 font-display text-4xl font-semibold text-[var(--navy-dark)]">
                  Kanban Studio
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--gray-text)]">
                  Keep momentum visible. Rename columns, drag cards between stages,
                  and capture quick notes without getting buried in settings.
                </p>
              </div>
              <div className="flex flex-col items-start gap-4 sm:items-end">
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setIsChatOpen(!isChatOpen)}
                    aria-expanded={isChatOpen}
                    className="rounded-full bg-[var(--secondary-purple)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110"
                  >
                    Ask AI
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-full border border-[var(--stroke)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--primary-blue)] transition hover:border-[var(--primary-blue)]"
                  >
                    Log out
                  </button>
                </div>
                <div className="rounded-2xl border border-[var(--stroke)] bg-[var(--surface)] px-5 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--gray-text)]">
                    Focus
                  </p>
                  <p className="mt-2 text-lg font-semibold text-[var(--primary-blue)]">
                    One board. Five columns. Zero clutter.
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {board.columns.map((column) => (
                <div
                  key={column.id}
                  className="flex items-center gap-2 rounded-full border border-[var(--stroke)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--navy-dark)]"
                >
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-yellow)]" />
                  {column.title}
                </div>
              ))}
            </div>
          </header>

          {error && (
            <p
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-700"
            >
              Your last change could not be saved, so it has been undone.
            </p>
          )}

          <DndContext
            id="kanban"
            sensors={sensors}
            collisionDetection={detectCollisions}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <section
              inert={isLocked}
              className={clsx(
                "grid transition-opacity",
                isChatOpen
                  ? "gap-4 pb-8 lg:grid-cols-[repeat(5,minmax(220px,1fr))] lg:overflow-x-auto"
                  : "gap-6 lg:grid-cols-5",
                isLocked && "opacity-60"
              )}
              data-testid="board"
            >
              {board.columns.map((column) => (
                <KanbanColumn
                  key={column.id}
                  column={column}
                  cards={column.cardIds.map((cardId) => board.cards[cardId])}
                  onRename={handleRenameColumn}
                  onAddCard={handleAddCard}
                  onEditCard={handleEditCard}
                  onDeleteCard={handleDeleteCard}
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
        </main>
      </div>
      <ChatSidebar
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        onSend={handleChat}
      />
    </>
  );
};
