import { createId, findArrowTarget, moveCard, type Column } from "@/lib/kanban";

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
