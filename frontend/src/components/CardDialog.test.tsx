import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CardBadges } from "@/components/CardBadges";
import { CardDialog } from "@/components/CardDialog";
import * as api from "@/lib/api";
import { makeCard, testDetails, testUser } from "@/test/board";

vi.mock("@/lib/api", { spy: true });
const getComments = vi.mocked(api.getComments);
const addComment = vi.mocked(api.addComment);
const deleteComment = vi.mocked(api.deleteComment);

const onSave = vi.fn();
const onClose = vi.fn();

const card = makeCard("card-1", "First", {
  labels: ["Launch"],
  checklist: [
    { text: "Draft", done: true },
    { text: "Send", done: false },
  ],
});

const open = (role: api.Role = "owner", shown = card) =>
  render(
    <CardDialog
      card={shown}
      details={{ ...testDetails, role }}
      user={testUser}
      onSave={onSave}
      onClose={onClose}
    />
  );
const clickButton = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

const comment = (id: number, username: string | null, body: string) => ({
  id,
  username,
  body,
  createdAt: "2027-01-01T10:00:00Z",
});

beforeEach(() => {
  vi.resetAllMocks();
  getComments.mockResolvedValue([]);
});

describe("fields", () => {
  it("saves every field that changed", async () => {
    open();
    await userEvent.type(screen.getByLabelText("Card title"), " edited ");
    await userEvent.selectOptions(screen.getByLabelText("Priority"), "Medium");
    fireEvent.change(screen.getByLabelText("Due date"), {
      target: { value: "2027-01-31" },
    });
    await userEvent.selectOptions(screen.getByLabelText("Assignee"), "other");
    await userEvent.type(screen.getByLabelText("Labels"), ", Q1, Launch");
    await clickButton("Save");

    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      title: "First edited",
      priority: "medium",
      dueDate: "2027-01-31",
      assignee: "other",
      labels: ["Launch", "Q1"],
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("clears fields", async () => {
    open("owner", {
      ...card,
      priority: "high",
      dueDate: "2027-01-31",
      assignee: "other",
    });
    await userEvent.selectOptions(screen.getByLabelText("Priority"), "None");
    fireEvent.change(screen.getByLabelText("Due date"), { target: { value: "" } });
    await userEvent.selectOptions(screen.getByLabelText("Assignee"), "Nobody");
    await userEvent.clear(screen.getByLabelText("Labels"));
    await clickButton("Save");
    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      priority: null,
      dueDate: null,
      assignee: null,
      labels: [],
    });
  });

  it("saves nothing when nothing changed, or on Cancel or Escape", async () => {
    open();
    await clickButton("Save");
    await userEvent.type(screen.getByLabelText("Card title"), "x");
    await clickButton("Cancel");
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("leaves out what someone else changed meanwhile", async () => {
    const { rerender } = open();
    rerender(
      <CardDialog
        card={{ ...card, title: "Theirs" }}
        details={testDetails}
        user={testUser}
        onSave={onSave}
        onClose={onClose}
      />
    );
    await userEvent.selectOptions(screen.getByLabelText("Priority"), "Low");
    await clickButton("Save");
    expect(onSave).toHaveBeenCalledExactlyOnceWith({ priority: "low" });
  });
});

describe("checklist", () => {
  it("adds, ticks, edits, and removes steps", async () => {
    open();
    await userEvent.type(screen.getByLabelText("Add a step"), "Third{Enter}");
    expect(onSave).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("Add a step"), "Fourth");
    await clickButton("Add");
    await userEvent.click(screen.getByLabelText("Done: Send"));
    await clickButton("Remove step 1");
    await userEvent.type(screen.getByLabelText("Step 1"), " it");
    // Blank ones are dropped, and one not yet added is kept.
    await userEvent.clear(screen.getByLabelText("Step 2"));
    await userEvent.type(screen.getByLabelText("Add a step"), "Last");
    await clickButton("Save");

    expect(onSave).toHaveBeenCalledExactlyOnceWith({
      checklist: [
        { text: "Send it", done: true },
        { text: "Fourth", done: false },
        { text: "Last", done: false },
      ],
    });
  });
});

describe("comments", () => {
  it("adds a comment", async () => {
    open();
    expect(await screen.findByText("No comments yet.")).toBeInTheDocument();
    addComment.mockResolvedValue(new Response());
    getComments.mockResolvedValue([comment(1, "user", "Hello")]);
    await userEvent.type(screen.getByLabelText("Add a comment"), "Hello");
    await clickButton("Comment");

    expect(addComment).toHaveBeenCalledExactlyOnceWith(1, "card-1", "Hello");
    expect(await screen.findByText("Hello")).toBeInTheDocument();
    expect(screen.getByLabelText("Add a comment")).toHaveValue("");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("keeps the text when it cannot be added", async () => {
    addComment.mockRejectedValue(new api.ApiError("That card no longer exists."));
    open();
    await userEvent.type(screen.getByLabelText("Add a comment"), "Hello");
    await clickButton("Comment");
    expect(await screen.findByText("That card no longer exists.")).toBeInTheDocument();
    expect(screen.getByLabelText("Add a comment")).toHaveValue("Hello");
  });

  it.each([
    ["owner", ["Mine", "Theirs", "Nobody's"]],
    ["editor", ["Mine"]],
    ["viewer", []],
  ] as const)("lets the %s delete %j", async (role, expected) => {
    getComments.mockResolvedValue([
      comment(1, "user", "Mine"),
      comment(2, "other", "Theirs"),
      comment(3, null, "Nobody's"),
    ]);
    deleteComment.mockResolvedValue(new Response());
    open(role);
    await screen.findByText("Mine");
    expect(screen.getByText("Deleted user")).toBeInTheDocument();
    const buttons = screen.queryAllByRole("button", { name: /^Delete the comment/ });
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual(
      expected.map((body) => `Delete the comment "${body}"`)
    );
    if (buttons.length) {
      await userEvent.click(buttons[0]);
      expect(deleteComment).toHaveBeenCalledExactlyOnceWith(1, 1);
    }
  });
});

describe("CardBadges", () => {
  it("summarizes a card", () => {
    render(
      <CardBadges
        card={{ ...card, priority: "high", dueDate: "2027-01-31", assignee: "other" }}
        isOverdue
      />
    );
    for (const text of ["High", "Overdue Jan 31, 2027", "Launch", "1/2 steps", "other"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });

  it("shows nothing for a plain card", () => {
    const { container } = render(
      <CardBadges card={makeCard("card-1", "First")} isOverdue={false} />
    );
    expect(container).toBeEmptyDOMElement();
  });
});
