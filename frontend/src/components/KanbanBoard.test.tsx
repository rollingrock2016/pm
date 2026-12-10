import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KanbanBoard } from "@/components/KanbanBoard";

const renderBoard = () => render(<KanbanBoard onLogout={vi.fn()} />);

const getFirstColumn = () => screen.getAllByTestId(/column-/i)[0];

describe("KanbanBoard", () => {
  it("renders five columns", () => {
    renderBoard();
    expect(screen.getAllByTestId(/column-/i)).toHaveLength(5);
  });

  it("renames a column", async () => {
    renderBoard();
    const column = getFirstColumn();
    const input = within(column).getByLabelText("Column title");
    await userEvent.clear(input);
    await userEvent.type(input, "New Name");
    expect(input).toHaveValue("New Name");
  });

  it("adds and removes a card", async () => {
    renderBoard();
    const column = getFirstColumn();
    const addButton = within(column).getByRole("button", {
      name: /add a card/i,
    });
    await userEvent.click(addButton);

    const titleInput = within(column).getByPlaceholderText(/card title/i);
    await userEvent.type(titleInput, "New card");
    const detailsInput = within(column).getByPlaceholderText(/details/i);
    await userEvent.type(detailsInput, "Notes");

    await userEvent.click(within(column).getByRole("button", { name: /add card/i }));

    expect(within(column).getByText("New card")).toBeInTheDocument();

    const deleteButton = within(column).getByRole("button", {
      name: /delete new card/i,
    });
    await userEvent.click(deleteButton);

    expect(within(column).queryByText("New card")).not.toBeInTheDocument();
  });

  it("deletes only the chosen card", async () => {
    renderBoard();
    await userEvent.click(
      screen.getByRole("button", { name: "Delete Align roadmap themes" })
    );

    expect(screen.queryByText("Align roadmap themes")).not.toBeInTheDocument();
    expect(screen.getByText("Gather customer signals")).toBeInTheDocument();
    expect(within(getFirstColumn()).getByText("1 cards")).toBeInTheDocument();
  });

  it("shows a placeholder when a column is emptied", async () => {
    renderBoard();
    await userEvent.click(
      screen.getByRole("button", { name: "Delete QA micro-interactions" })
    );

    expect(
      within(screen.getByTestId("column-col-review")).getByText("Drop a card here")
    ).toBeInTheDocument();
  });
});
