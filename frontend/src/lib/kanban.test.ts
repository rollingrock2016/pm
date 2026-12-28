import {
  addCard,
  createId,
  deleteCard,
  dropCard,
  editCard,
  filterColumns,
  findArrowTarget,
  isOverdue,
  listLabels,
  moveCard,
  NO_FILTER,
  parseLabels,
  renameColumn,
  type Column,
} from "@/lib/kanban";
import { makeCard, testBoard } from "@/test/board";

describe("moveCard", () => {
  const baseColumns: Column[] = [
    { id: "col-a", title: "A", cardIds: ["card-1", "card-2"] },
    { id: "col-b", title: "B", cardIds: ["card-3"] },
  ];

  it("reorders cards in the same column", () => {
    const result = moveCard(baseColumns, "card-2", "card-1");
    expect(result[0].cardIds).toEqual(["card-2", "card-1"]);
  });

  it("moves cards to another column", () => {
    const result = moveCard(baseColumns, "card-2", "card-3");
    expect(result[0].cardIds).toEqual(["card-1"]);
    expect(result[1].cardIds).toEqual(["card-2", "card-3"]);
  });

  it("drops cards to the end of a column", () => {
    const result = moveCard(baseColumns, "card-1", "col-b");
    expect(result[0].cardIds).toEqual(["card-2"]);
    expect(result[1].cardIds).toEqual(["card-3", "card-1"]);
  });

  it("inserts before the card it is dropped on", () => {
    const result = moveCard(baseColumns, "card-3", "card-2");
    expect(result[0].cardIds).toEqual(["card-1", "card-3", "card-2"]);
    expect(result[1].cardIds).toEqual([]);
  });

  it("inserts after the card it is dropped on, when asked", () => {
    const result = moveCard(baseColumns, "card-3", "card-2", true);
    expect(result[0].cardIds).toEqual(["card-1", "card-2", "card-3"]);
    expect(result[1].cardIds).toEqual([]);
  });

  it("moves a card to the end when dropped on its own column", () => {
    const result = moveCard(baseColumns, "card-1", "col-a");
    expect(result[0].cardIds).toEqual(["card-2", "card-1"]);
  });

  it("moves a card into an empty column", () => {
    const columns = [...baseColumns, { id: "col-c", title: "C", cardIds: [] }];
    const result = moveCard(columns, "card-3", "col-c");
    expect(result[1].cardIds).toEqual([]);
    expect(result[2].cardIds).toEqual(["card-3"]);
  });

  it.each([
    ["an unknown card", "missing", "card-1"],
    ["an unknown target", "card-1", "missing"],
    ["the card itself", "card-1", "card-1"],
  ])("leaves the columns unchanged for %s", (_, activeId, overId) => {
    expect(moveCard(baseColumns, activeId, overId)).toBe(baseColumns);
  });

  it("does not mutate its input", () => {
    const before = structuredClone(baseColumns);
    moveCard(baseColumns, "card-1", "card-3");
    expect(baseColumns).toEqual(before);
  });
});

describe("findArrowTarget", () => {
  const columns: Column[] = [
    { id: "col-a", title: "A", cardIds: ["card-1", "card-2", "card-3"] },
    { id: "col-b", title: "B", cardIds: ["card-4", "card-5"] },
    { id: "col-c", title: "C", cardIds: [] },
  ];

  it.each([
    ["card-2", "ArrowUp", "card-1"],
    ["card-2", "ArrowDown", "card-3"],
    ["card-1", "ArrowUp", undefined],
    ["card-3", "ArrowDown", undefined],
    ["card-2", "ArrowRight", "card-5"],
    ["card-5", "ArrowLeft", "card-2"],
    // The next column is shorter, so its last card.
    ["card-3", "ArrowRight", "card-5"],
    // An empty column, and back.
    ["card-4", "ArrowRight", "col-c"],
    ["col-c", "ArrowLeft", "card-4"],
    ["col-c", "ArrowDown", undefined],
    ["card-1", "ArrowLeft", undefined],
    ["col-c", "ArrowRight", undefined],
    ["card-1", "Space", undefined],
  ])("from %s, %s goes to %s", (from, key, target) => {
    expect(findArrowTarget(columns, from, key)).toBe(target);
  });
});

describe("createId", () => {
  it("creates unique prefixed ids", () => {
    const ids = Array.from({ length: 100 }, () => createId("card"));
    expect(new Set(ids).size).toBe(100);
    expect(ids.every((id) => id.startsWith("card-"))).toBe(true);
  });
});

describe("changes", () => {
  const ids = (board: typeof testBoard, column: number) =>
    board.columns[column].cardIds;

  it("adds the same card each time it is applied", () => {
    const change = addCard("col-done", "New", "Notes");
    const [first, second] = [change(testBoard), change(testBoard)];
    expect(first).toEqual(second);
    const [id] = ids(first, 4);
    expect(first.cards[id]).toEqual(makeCard(id, "New", { details: "Notes" }));
  });

  it("edits, renames, and deletes", () => {
    const edited = editCard("card-1", { priority: "low" })(testBoard);
    expect(edited.cards["card-1"]).toEqual(makeCard("card-1", "First", { priority: "low" }));
    expect(renameColumn("col-done", "Shipped")(testBoard).columns[4].title).toBe("Shipped");
    const deleted = deleteCard("card-1")(testBoard);
    expect(ids(deleted, 0)).toEqual(["card-2"]);
    expect(Object.keys(deleted.cards)).toEqual(["card-2", "card-3"]);
  });

  it("does nothing to a card that someone else has deleted", () => {
    const board = deleteCard("card-1")(testBoard);
    expect(editCard("card-1", { title: "Back" })(board)).toBe(board);
    expect(deleteCard("card-1")(board)).toEqual(board);
    expect(dropCard("card-1", "card-3", "col-review", false)(board)).toEqual(board);
  });

  it("drops a card at the end of the column if its target was deleted", () => {
    const board = deleteCard("card-3")(testBoard);
    const result = dropCard("card-1", "card-3", "col-review", false)(board);
    expect(ids(result, 3)).toEqual(["card-1"]);
  });
});

describe("isOverdue", () => {
  it.each([
    ["col-review", "2027-01-01", true],
    ["col-review", "2027-01-02", false],
    ["col-review", null, false],
    ["col-done", "2027-01-01", false],
  ])("in %s, due %s: %s", (columnId, dueDate, expected) => {
    const card = makeCard("card-1", "First", { dueDate });
    expect(isOverdue(columnId, card, "2027-01-02")).toBe(expected);
  });
});

describe("filterColumns", () => {
  const board = {
    ...testBoard,
    cards: {
      "card-1": makeCard("card-1", "First", {
        priority: "high",
        assignee: "user",
        labels: ["Launch"],
        dueDate: "2027-01-01",
      }),
      "card-2": makeCard("card-2", "Second", { priority: "high", labels: ["Ads"] }),
      "card-3": makeCard("card-3", "Third", { assignee: "user" }),
    },
  };

  it.each([
    [{}, ["card-1", "card-2", "card-3"]],
    [{ text: " SECOND " }, ["card-2"]],
    [{ text: "third details" }, ["card-3"]],
    [{ text: "launch" }, ["card-1"]],
    [{ priority: "high" }, ["card-1", "card-2"]],
    [{ assignee: "user" }, ["card-1", "card-3"]],
    [{ label: "Ads" }, ["card-2"]],
    [{ isOverdue: true }, ["card-1"]],
    [{ priority: "high", assignee: "user" }, ["card-1"]],
    [{ text: "nothing" }, []],
  ])("%j shows %j", (filter, expected) => {
    const columns = filterColumns(board, { ...NO_FILTER, ...filter }, "2027-01-02");
    expect(columns.flatMap((column) => column.cardIds)).toEqual(expected);
  });

  it("lists every label once", () => {
    expect(listLabels(board)).toEqual(["Ads", "Launch"]);
  });
});

it("reads labels from text", () => {
  expect(parseLabels(" a, b c,,a, ")).toEqual(["a", "b c"]);
  expect(parseLabels("")).toEqual([]);
});
