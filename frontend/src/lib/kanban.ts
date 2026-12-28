export type Priority = "low" | "medium" | "high";

export type ChecklistItem = { text: string; done: boolean };

export type Card = {
  id: string;
  title: string;
  details: string;
  priority: Priority | null;
  // Such as "2027-01-31".
  dueDate: string | null;
  // A username.
  assignee: string | null;
  labels: string[];
  checklist: ChecklistItem[];
};

export type Column = {
  id: string;
  title: string;
  cardIds: string[];
};

export type BoardData = {
  columns: Column[];
  cards: Record<string, Card>;
};

// A change to a board. It can be applied again to a newer version of the board, so
// it must do nothing if what it changes is no longer there.
export type Change = (board: BoardData) => BoardData;

// Cards in this column are finished.
const DONE = "col-done";

// The column with this id, or the one holding the card with this id.
export const findColumn = (columns: Column[], id: string) =>
  columns.find((column) => column.id === id || column.cardIds.includes(id));

export const moveCard = (
  columns: Column[],
  activeId: string,
  overId: string,
  // Between columns, whether to place the card after the one it is dropped on.
  isAfter = false
): Column[] => {
  const from = findColumn(columns, activeId);
  const to = findColumn(columns, overId);
  if (!from || !to || activeId === overId) {
    return columns;
  }

  // Taken before the card is removed, so within a column it goes after the card
  // it is dropped on when moving down, and before it when moving up.
  const overIndex = to.cardIds.indexOf(overId);

  return columns.map((column) => {
    if (column !== from && column !== to) {
      return column;
    }
    const cardIds = column.cardIds.filter((id) => id !== activeId);
    if (column === to) {
      const index =
        overIndex === -1
          ? cardIds.length
          : overIndex + (isAfter && from !== to ? 1 : 0);
      cardIds.splice(index, 0, activeId);
    }
    return { ...column, cardIds };
  });
};

// The card, or empty column, that an arrow key moves to from the one given.
// Undefined if there is nothing that way, or for any other key.
export const findArrowTarget = (
  columns: Column[],
  fromId: string,
  key: string
): string | undefined => {
  const column = findColumn(columns, fromId)!;
  const cardIndex = column.cardIds.indexOf(fromId);

  if (key === "ArrowUp" || key === "ArrowDown") {
    return column.cardIds[cardIndex + (key === "ArrowUp" ? -1 : 1)];
  }
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const next =
      columns[columns.indexOf(column) + (key === "ArrowLeft" ? -1 : 1)];
    return next?.cardIds[Math.max(cardIndex, 0)] ?? next?.cardIds.at(-1) ?? next?.id;
  }
};

export const createId = (prefix: string) => {
  const randomPart = Math.random().toString(36).slice(2, 8);
  const timePart = Date.now().toString(36);
  return `${prefix}-${randomPart}${timePart}`;
};

export const renameColumn =
  (columnId: string, title: string): Change =>
  (board) => ({
    ...board,
    columns: board.columns.map((column) =>
      column.id === columnId ? { ...column, title } : column
    ),
  });

export const addCard = (
  columnId: string,
  title: string,
  details: string
): Change => {
  // Outside the change, so that applying it again does not give a new id.
  const id = createId("card");
  const card: Card = {
    id,
    title,
    details,
    priority: null,
    dueDate: null,
    assignee: null,
    labels: [],
    checklist: [],
  };
  return (board) => ({
    cards: { ...board.cards, [id]: card },
    columns: board.columns.map((column) =>
      column.id === columnId
        ? { ...column, cardIds: [...column.cardIds, id] }
        : column
    ),
  });
};

export const editCard =
  (id: string, fields: Partial<Card>): Change =>
  (board) =>
    board.cards[id]
      ? {
          ...board,
          cards: { ...board.cards, [id]: { ...board.cards[id], ...fields } },
        }
      : board;

export const deleteCard =
  (cardId: string): Change =>
  (board) => ({
    cards: Object.fromEntries(
      Object.entries(board.cards).filter(([id]) => id !== cardId)
    ),
    columns: board.columns.map((column) => ({
      ...column,
      cardIds: column.cardIds.filter((id) => id !== cardId),
    })),
  });

export const dropCard =
  (
    activeId: string,
    overId: string,
    // Where the card goes if the one it is dropped on has since been deleted.
    overColumnId: string,
    isAfter: boolean
  ): Change =>
  (board) => ({
    ...board,
    columns: moveCard(
      board.columns,
      activeId,
      findColumn(board.columns, overId) ? overId : overColumnId,
      isAfter
    ),
  });

// The user's own date, such as "2027-01-31". Sweden writes dates this way.
export const getToday = () => new Date().toLocaleDateString("sv-SE");

export const isOverdue = (columnId: string, card: Card, today: string) =>
  columnId !== DONE && card.dueDate !== null && card.dueDate < today;

export type Filter = {
  text: string;
  // These are empty to show every card.
  priority: string;
  assignee: string;
  label: string;
  isOverdue: boolean;
};

export const NO_FILTER: Filter = {
  text: "",
  priority: "",
  assignee: "",
  label: "",
  isOverdue: false,
};

// The columns with only the cards that match every part of the filter.
export const filterColumns = (
  board: BoardData,
  filter: Filter,
  today: string
): Column[] => {
  const text = filter.text.trim().toLowerCase();
  const matches = (columnId: string, card: Card) =>
    [card.title, card.details, ...card.labels].some((value) =>
      value.toLowerCase().includes(text)
    ) &&
    (!filter.priority || card.priority === filter.priority) &&
    (!filter.assignee || card.assignee === filter.assignee) &&
    (!filter.label || card.labels.includes(filter.label)) &&
    (!filter.isOverdue || isOverdue(columnId, card, today));

  return board.columns.map((column) => ({
    ...column,
    cardIds: column.cardIds.filter((id) => matches(column.id, board.cards[id])),
  }));
};

// Every label on the board, in order.
export const listLabels = (board: BoardData) =>
  [...new Set(Object.values(board.cards).flatMap((card) => card.labels))].sort();

// "a, b, a" to ["a", "b"].
export const parseLabels = (text: string) => [
  ...new Set(
    text
      .split(",")
      .map((label) => label.trim())
      .filter(Boolean)
  ),
];
