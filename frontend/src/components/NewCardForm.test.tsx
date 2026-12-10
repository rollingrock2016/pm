import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NewCardForm } from "@/components/NewCardForm";

const openForm = async () => {
  const onAdd = vi.fn();
  render(<NewCardForm onAdd={onAdd} />);
  await userEvent.click(screen.getByRole("button", { name: "Add a card" }));
  return onAdd;
};

describe("NewCardForm", () => {
  it("submits trimmed values and closes", async () => {
    const onAdd = await openForm();
    await userEvent.type(screen.getByPlaceholderText("Card title"), "  Title ");
    await userEvent.type(screen.getByPlaceholderText("Details"), " Notes ");
    await userEvent.click(screen.getByRole("button", { name: "Add card" }));

    expect(onAdd).toHaveBeenCalledExactlyOnceWith("Title", "Notes");
    expect(screen.queryByPlaceholderText("Card title")).not.toBeInTheDocument();
  });

  it("ignores a blank title", async () => {
    const onAdd = await openForm();
    await userEvent.type(screen.getByPlaceholderText("Card title"), "   ");
    await userEvent.click(screen.getByRole("button", { name: "Add card" }));

    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText("Card title")).toBeInTheDocument();
  });

  it("discards the draft on cancel", async () => {
    const onAdd = await openForm();
    await userEvent.type(screen.getByPlaceholderText("Card title"), "Draft");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Add a card" }));

    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText("Card title")).toHaveValue("");
  });
});
