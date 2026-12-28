import { useCallback, useState } from "react";
import clsx from "clsx";
import { ActivityDialog } from "@/components/ActivityDialog";
import { CardDialog } from "@/components/CardDialog";
import { ChatSidebar } from "@/components/ChatSidebar";
import { EditableTitle } from "@/components/EditableTitle";
import { ErrorText } from "@/components/ErrorText";
import { FilterBar } from "@/components/FilterBar";
import { KanbanBoard } from "@/components/KanbanBoard";
import { MembersDialog } from "@/components/MembersDialog";
import { PageMessage } from "@/components/PageMessage";
import { TopBar } from "@/components/TopBar";
import {
  ApiError,
  getBoardDetails,
  renameBoard,
  sendChat,
  type ChatMessage,
  type User,
} from "@/lib/api";
import { editCard, listLabels, NO_FILTER } from "@/lib/kanban";
import { primaryButtonClass, secondaryButtonClass } from "@/lib/styles";
import { useBoard } from "@/lib/useBoard";
import { useLoad } from "@/lib/useLoad";
import { useSubmit } from "@/lib/useSubmit";

type BoardPageProps = {
  boardId: number;
  user: User;
  onLogout: () => void;
};

export const BoardPage = ({ boardId, user, onLogout }: BoardPageProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const {
    board,
    error,
    isReloading,
    updateBoard,
    waitForSaves,
    showSavedBoard,
  } = useBoard(boardId, isDragging);
  const fetchDetails = useCallback(() => getBoardDetails(boardId), [boardId]);
  const {
    data: details,
    error: detailsError,
    reload: reloadDetails,
  } = useLoad(fetchDetails);
  const renaming = useSubmit();
  const [filter, setFilter] = useState(NO_FILTER);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isAiWorking, setIsAiWorking] = useState(false);
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  const [openDialog, setOpenDialog] = useState<"members" | "activity" | null>(null);

  const topBar = <TopBar user={user} onLogout={onLogout} canLeave={waitForSaves} />;

  if (!board || !details) {
    return (
      <>
        {topBar}
        {error || detailsError ? (
          <PageMessage
            isError
            message="Could not load this board. It may have been deleted, or is no longer shared with you."
          >
            <a href="#/" className="font-semibold text-[var(--primary-blue)]">
              Go to your boards
            </a>
          </PageMessage>
        ) : (
          <PageMessage message="Loading..." />
        )}
      </>
    );
  }

  const canEdit = details.role !== "viewer";
  const openCard = openCardId ? board.cards[openCardId] : undefined;

  const handleRename = (name: string) =>
    renaming.submit(async () => {
      await renameBoard(boardId, name);
      await reloadDetails();
    });

  // The board is locked meanwhile, so neither side overwrites the other.
  const handleChat = async (message: string, history: ChatMessage[]) => {
    setIsAiWorking(true);
    try {
      if (!(await waitForSaves())) {
        throw new ApiError(
          "Your last change could not be saved, so the message was not sent."
        );
      }
      const { reply, saved } = await sendChat(boardId, message, history);
      if (saved) {
        showSavedBoard(saved);
      }
      return reply;
    } finally {
      setIsAiWorking(false);
    }
  };

  const showActivity = async () => {
    // So that it includes the latest change.
    await waitForSaves();
    setOpenDialog("activity");
  };

  return (
    <>
      <div
        className={clsx(isChatOpen && "pb-[55dvh] lg:pb-0 lg:pr-[380px]")}
      >
        {topBar}
        <main className="mx-auto flex min-h-screen max-w-[1500px] flex-col gap-6 px-6 pb-16 pt-8">
          <header className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="min-w-0 flex-1 basis-64">
                <EditableTitle
                  title={details.name}
                  label="Board name"
                  canEdit={details.role === "owner"}
                  onRename={handleRename}
                  maxLength={80}
                  className="text-3xl"
                />
              </h1>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setOpenDialog("members")}
                  className={secondaryButtonClass}
                >
                  Members ({details.members.length})
                </button>
                <button
                  type="button"
                  onClick={showActivity}
                  className={secondaryButtonClass}
                >
                  Activity
                </button>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setIsChatOpen(!isChatOpen)}
                    aria-expanded={isChatOpen}
                    className={primaryButtonClass}
                  >
                    Ask AI
                  </button>
                )}
              </div>
            </div>
            <ErrorText message={renaming.error} />
            {!canEdit && (
              <p className="text-sm text-[var(--gray-text)]">
                You can view this board, but not change it.
              </p>
            )}
            <FilterBar
              filter={filter}
              assignees={details.members.map(({ username }) => username)}
              labels={listLabels(board)}
              onChange={setFilter}
            />
          </header>

          {error && (
            <p
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-700"
            >
              Your last change could not be saved, so it has been undone.
            </p>
          )}

          <KanbanBoard
            board={board}
            filter={filter}
            canEdit={canEdit}
            isLocked={isAiWorking || isReloading}
            isCompact={isChatOpen}
            onChange={updateBoard}
            onOpenCard={setOpenCardId}
            onDragChange={setIsDragging}
            // The filter could hide the new card.
            onAddCard={() => setFilter(NO_FILTER)}
          />
        </main>
      </div>
      {canEdit && (
        <ChatSidebar
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          onSend={handleChat}
        />
      )}
      {openCard && (
        <CardDialog
          key={openCard.id}
          card={openCard}
          details={details}
          user={user}
          onSave={(fields) => updateBoard(editCard(openCard.id, fields))}
          onClose={() => setOpenCardId(null)}
        />
      )}
      {openDialog === "members" && (
        <MembersDialog
          details={details}
          user={user}
          onChanged={reloadDetails}
          onClose={() => setOpenDialog(null)}
        />
      )}
      {openDialog === "activity" && (
        <ActivityDialog boardId={boardId} onClose={() => setOpenDialog(null)} />
      )}
    </>
  );
};
