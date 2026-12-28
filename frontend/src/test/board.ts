import type { BoardDetails, User } from "@/lib/api";
import type { BoardData, Card } from "@/lib/kanban";

export const makeCard = (id: string, title: string, fields: Partial<Card> = {}): Card => ({
  id,
  title,
  details: `${title} details`,
  priority: null,
  dueDate: null,
  assignee: null,
  labels: [],
  checklist: [],
  ...fields,
});

export const testBoard: BoardData = {
  columns: [
    { id: "col-backlog", title: "Backlog", cardIds: ["card-1", "card-2"] },
    { id: "col-discovery", title: "Discovery", cardIds: [] },
    { id: "col-progress", title: "In Progress", cardIds: [] },
    { id: "col-review", title: "Review", cardIds: ["card-3"] },
    { id: "col-done", title: "Done", cardIds: [] },
  ],
  cards: {
    "card-1": makeCard("card-1", "First"),
    "card-2": makeCard("card-2", "Second"),
    "card-3": makeCard("card-3", "Third"),
  },
};

export const testUser: User = { username: "user", isAdmin: false };

export const testDetails: BoardDetails = {
  id: 1,
  name: "Launch",
  role: "owner",
  members: [
    { username: "user", role: "owner" },
    { username: "other", role: "editor" },
  ],
};
