export type Card = {
  id: string;
  title: string;
  details: string;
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

// The column with this id, or the one holding the card with this id.
const findColumn = (columns: Column[], id: string) =>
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
