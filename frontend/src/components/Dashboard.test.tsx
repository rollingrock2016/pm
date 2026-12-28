import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Dashboard } from "@/components/Dashboard";
import * as api from "@/lib/api";
import { makeCard } from "@/test/board";

vi.mock("@/lib/api", { spy: true });
const getBoards = vi.mocked(api.getBoards);
const getTasks = vi.mocked(api.getTasks);
const createBoard = vi.mocked(api.createBoard);
const deleteBoard = vi.mocked(api.deleteBoard);

const board: api.BoardSummary = {
  id: 1,
  name: "Launch",
  role: "owner",
  owner: "user",
  updatedAt: "2027-01-01T10:00:00Z",
  cardCount: 4,
  doneCount: 1,
  dueDates: ["2000-01-01", "2000-01-02", "2999-01-01"],
};
const shared: api.BoardSummary = {
  ...board,
  id: 2,
  name: "Theirs",
  role: "viewer",
  owner: "other",
  cardCount: 0,
  doneCount: 0,
  dueDates: [],
};

const tile = async (id: number) => within(await screen.findByTestId(`board-${id}`));

beforeEach(() => {
  vi.resetAllMocks();
  window.location.hash = "";
  getBoards.mockResolvedValue([board, shared]);
  getTasks.mockResolvedValue([]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Dashboard", () => {
  it("lists boards with their progress", async () => {
    render(<Dashboard />);
    const first = await tile(1);
    expect(first.getByRole("link", { name: "Launch" })).toHaveAttribute(
      "href",
      "#/boards/1"
    );
    expect(first.getByText("Your board")).toBeInTheDocument();
    expect(first.getByText("1 of 4 done")).toBeInTheDocument();
    expect(first.getByText("2 overdue")).toBeInTheDocument();

    const second = await tile(2);
    expect(second.getByText("Shared by other, as viewer")).toBeInTheDocument();
    expect(second.queryByText(/overdue/)).not.toBeInTheDocument();
    expect(second.queryByRole("button")).not.toBeInTheDocument();
  });

  it("explains what to do without any boards", async () => {
    getBoards.mockResolvedValue([]);
    render(<Dashboard />);
    expect(await screen.findByText(/You have no boards yet/)).toBeInTheDocument();
  });

  it("shows an error when loading fails", async () => {
    getBoards.mockRejectedValue(new TypeError());
    render(<Dashboard />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the server"
    );
  });

  it("creates a board and opens it", async () => {
    createBoard.mockResolvedValue({ id: 7, name: "New", role: "owner", members: [] });
    render(<Dashboard />);
    await userEvent.type(screen.getByLabelText("New board name"), "New{Enter}");
    expect(createBoard).toHaveBeenCalledExactlyOnceWith("New");
    await waitFor(() => expect(window.location.hash).toBe("#/boards/7"));
  });

  it("deletes a board only once confirmed", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    render(<Dashboard />);
    const button = (await tile(1)).getByRole("button", { name: "Delete Launch" });
    await userEvent.click(button);
    expect(deleteBoard).not.toHaveBeenCalled();

    confirm.mockReturnValueOnce(true);
    deleteBoard.mockResolvedValue(new Response());
    getBoards.mockResolvedValue([shared]);
    await userEvent.click(button);
    expect(deleteBoard).toHaveBeenCalledExactlyOnceWith(1);
    await waitFor(() => expect(screen.queryByText("Launch")).not.toBeInTheDocument());
  });

  it("lists the user's tasks", async () => {
    getTasks.mockResolvedValue([
      {
        boardId: 2,
        boardName: "Theirs",
        columnTitle: "Review",
        card: makeCard("card-1", "Check copy", { dueDate: "2000-01-31" }),
      },
    ]);
    render(<Dashboard />);
    expect(await screen.findByRole("link", { name: "Check copy" })).toHaveAttribute(
      "href",
      "#/boards/2"
    );
    expect(screen.getByText("Theirs, Review")).toBeInTheDocument();
    expect(screen.getByText("Due Jan 31, 2000")).toHaveClass("text-red-700");
  });
});
