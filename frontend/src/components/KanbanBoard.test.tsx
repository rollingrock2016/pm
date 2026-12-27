import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KanbanBoard } from "@/components/KanbanBoard";
import * as api from "@/lib/api";
import { testBoard } from "@/test/board";

vi.mock("@/lib/api", { spy: true });
const getBoard = vi.mocked(api.getBoard);
const saveBoard = vi.mocked(api.saveBoard);
const sendChat = vi.mocked(api.sendChat);

const onLogout = vi.fn();
const onSessionExpired = vi.fn();

const startRender = () =>
  render(<KanbanBoard onLogout={onLogout} onSessionExpired={onSessionExpired} />);

const renderBoard = async () => {
  startRender();
  await screen.findByTestId("column-col-backlog");
};

const column = (id = "col-backlog") => within(screen.getByTestId(`column-${id}`));
const clickButton = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));
const titleInput = () => column().getByLabelText("Column title");
const lastSave = () => saveBoard.mock.lastCall![0];

// Makes the next save wait until the returned function is called.
const holdNextSave = () => {
  const { promise, resolve } = Promise.withResolvers<boolean>();
  saveBoard.mockReturnValueOnce(promise);
  return () => resolve(true);
};

// Makes the next save wait until the returned function is called, then fail.
const holdNextFailedSave = () => {
  const { promise, reject } = Promise.withResolvers<boolean>();
  saveBoard.mockReturnValueOnce(promise);
  return () => reject(new Error());
};

beforeEach(() => {
  vi.resetAllMocks();
  getBoard.mockResolvedValue(testBoard);
  saveBoard.mockResolvedValue(true);
});

describe("loading", () => {
  it("shows a message while loading", () => {
    getBoard.mockReturnValue(new Promise(() => {}));
    startRender();
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("shows the saved board without saving it again", async () => {
    await renderBoard();
    expect(screen.getAllByTestId(/^column-/)).toHaveLength(5);
    expect(screen.getAllByTestId(/^card-/)).toHaveLength(3);
    expect(saveBoard).not.toHaveBeenCalled();
  });

  it("shows an error when loading fails", async () => {
    getBoard.mockRejectedValue(new Error());
    startRender();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load your board"
    );
  });

  it("reports an expired session", async () => {
    getBoard.mockResolvedValue(null);
    startRender();
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
  });
});

describe("cards", () => {
  it("adds a card", async () => {
    await renderBoard();
    await userEvent.click(column().getByRole("button", { name: "Add a card" }));
    await userEvent.type(screen.getByPlaceholderText("Card title"), "New");
    await userEvent.type(screen.getByPlaceholderText("Details"), "Notes");
    await clickButton("Add card");

    expect(column().getByText("New")).toBeInTheDocument();
    const id = lastSave().columns[0].cardIds[2];
    expect(lastSave().cards[id]).toEqual({ id, title: "New", details: "Notes" });
  });

  it("saves a card without details as it is, and says so on screen", async () => {
    await renderBoard();
    await userEvent.click(column().getByRole("button", { name: "Add a card" }));
    await userEvent.type(screen.getByPlaceholderText("Card title"), "New");
    await clickButton("Add card");

    expect(column().getByText("No details yet.")).toBeInTheDocument();
    const id = lastSave().columns[0].cardIds[2];
    expect(lastSave().cards[id].details).toBe("");

    await clickButton("Edit New");
    expect(screen.getByLabelText("Details")).toHaveValue("");
  });

  it("deletes only the chosen card", async () => {
    await renderBoard();
    await clickButton("Delete First");

    expect(screen.queryByText("First")).not.toBeInTheDocument();
    expect(column().getByText("1 card")).toBeInTheDocument();
    expect(lastSave().columns[0].cardIds).toEqual(["card-2"]);
    expect(Object.keys(lastSave().cards)).toEqual(["card-2", "card-3"]);
  });

  it("shows a placeholder when a column is emptied", async () => {
    await renderBoard();
    await clickButton("Delete Third");
    expect(column("col-review").getByText("Drop a card here")).toBeInTheDocument();
  });

  it("edits a card", async () => {
    await renderBoard();
    await clickButton("Edit First");
    const title = screen.getByLabelText("Card title");
    expect(title).toHaveValue("First");
    expect(screen.getByLabelText("Details")).toHaveValue("First details");

    await userEvent.clear(title);
    await userEvent.type(title, "Changed");
    await userEvent.clear(screen.getByLabelText("Details"));
    await clickButton("Save");

    expect(column().getByText("Changed")).toBeInTheDocument();
    expect(lastSave()).toEqual({
      ...testBoard,
      cards: {
        ...testBoard.cards,
        "card-1": { id: "card-1", title: "Changed", details: "" },
      },
    });
  });

  it("does not save a blank or cancelled edit", async () => {
    await renderBoard();
    await clickButton("Edit First");
    await userEvent.clear(screen.getByLabelText("Card title"));
    await userEvent.type(screen.getByLabelText("Card title"), "  ");
    await clickButton("Save");
    expect(screen.getByLabelText("Card title")).toBeInTheDocument();

    await clickButton("Cancel");
    expect(column().getByText("First")).toBeInTheDocument();
    expect(saveBoard).not.toHaveBeenCalled();
  });
});

describe("column titles", () => {
  it("saves once, when the user leaves the field", async () => {
    await renderBoard();
    await userEvent.clear(titleInput());
    await userEvent.type(titleInput(), "Ideas");
    expect(saveBoard).not.toHaveBeenCalled();

    await userEvent.tab();
    expect(saveBoard).toHaveBeenCalledOnce();
    expect(lastSave().columns[0].title).toBe("Ideas");
    expect(titleInput()).toHaveValue("Ideas");
  });

  it("saves on Enter", async () => {
    await renderBoard();
    await userEvent.type(titleInput(), " two{Enter}");
    expect(saveBoard).toHaveBeenCalledOnce();
    expect(lastSave().columns[0].title).toBe("Backlog two");
  });

  it.each(["   ", "Backlog"])("ignores a blank or unchanged title: %j", async (title) => {
    await renderBoard();
    await userEvent.clear(titleInput());
    await userEvent.type(titleInput(), title);
    await userEvent.tab();
    expect(titleInput()).toHaveValue("Backlog");
    expect(saveBoard).not.toHaveBeenCalled();
  });
});

describe("saving", () => {
  it("saves one board at a time, then the latest", async () => {
    const finishSave = holdNextSave();
    await renderBoard();
    await clickButton("Delete First");
    await clickButton("Delete Second");
    await clickButton("Delete Third");
    expect(saveBoard).toHaveBeenCalledOnce();

    finishSave();
    await waitFor(() => expect(saveBoard).toHaveBeenCalledTimes(2));
    expect(lastSave().cards).toEqual({});
  });

  it("undoes the change and shows an error when a save fails", async () => {
    saveBoard.mockRejectedValueOnce(new Error());
    await renderBoard();
    await clickButton("Delete First");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be saved"
    );
    expect(await screen.findByText("First")).toBeInTheDocument();

    await clickButton("Delete Second");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(Object.keys(lastSave().cards)).toEqual(["card-1", "card-3"]);
  });

  it("locks the board and ignores changes while reloading after a failed save", async () => {
    await renderBoard();
    const { promise, resolve } = Promise.withResolvers<typeof testBoard>();
    getBoard.mockReturnValueOnce(promise);
    saveBoard.mockRejectedValueOnce(new Error());
    await clickButton("Delete First");
    await screen.findByRole("alert");
    expect(screen.getByTestId("board")).toHaveAttribute("inert");

    // jsdom does not enforce inert, so this stands in for a drag finishing.
    await clickButton("Delete Second");
    resolve(testBoard);

    expect(await screen.findByText("First")).toBeInTheDocument();
    expect(screen.getByText("Second")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("could not be saved");
    expect(screen.getByTestId("board")).not.toHaveAttribute("inert");
    expect(saveBoard).toHaveBeenCalledOnce();
  });

  it("hides the board when it can be neither saved nor reloaded", async () => {
    await renderBoard();
    saveBoard.mockRejectedValue(new Error());
    getBoard.mockRejectedValue(new Error());
    await clickButton("Delete First");

    expect(await screen.findByText(/Could not load your board/)).toBeInTheDocument();
  });

  it("reports an expired session", async () => {
    saveBoard.mockResolvedValue(false);
    await renderBoard();
    await clickButton("Delete First");
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
  });

  it("finishes saving before logging out", async () => {
    const finishSave = holdNextSave();
    await renderBoard();
    await clickButton("Delete First");
    await clickButton("Log out");
    expect(onLogout).not.toHaveBeenCalled();

    finishSave();
    await waitFor(() => expect(onLogout).toHaveBeenCalledOnce());
  });

  it("stays logged in when the save fails, until asked again", async () => {
    const failSave = holdNextFailedSave();
    await renderBoard();
    await clickButton("Delete First");
    await clickButton("Log out");
    failSave();

    expect(await screen.findByText("First")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("could not be saved");
    expect(onLogout).not.toHaveBeenCalled();

    await clickButton("Log out");
    expect(onLogout).toHaveBeenCalledOnce();
  });
});

describe("chat", () => {
  const ask = async (message: string) => {
    await userEvent.click(screen.getByRole("button", { name: "Ask AI" }));
    await userEvent.type(screen.getByLabelText("Message"), `${message}{Enter}`);
  };

  it("is closed at first", async () => {
    await renderBoard();
    expect(screen.getByLabelText("Message")).not.toBeVisible();
  });

  it("shows the AI's changes without saving them again", async () => {
    const board = structuredClone(testBoard);
    board.cards["card-1"].title = "Changed by AI";
    sendChat.mockResolvedValue({ reply: "Done.", board });
    await renderBoard();
    await ask("Rename it");

    expect(await screen.findByText("Done.")).toBeInTheDocument();
    expect(column().getByText("Changed by AI")).toBeInTheDocument();
    expect(saveBoard).not.toHaveBeenCalled();
  });

  it("closes an open edit form when the AI changes that card", async () => {
    const board = structuredClone(testBoard);
    board.cards["card-1"].title = "Changed by AI";
    sendChat.mockResolvedValue({ reply: "Done.", board });
    await renderBoard();
    await clickButton("Edit First");
    await ask("Rename it");

    expect(await screen.findByText("Done.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Card title")).not.toBeInTheDocument();
    expect(column().getByText("Changed by AI")).toBeInTheDocument();
    expect(saveBoard).not.toHaveBeenCalled();
  });

  it("keeps an edit form open when the AI changes another card", async () => {
    const board = structuredClone(testBoard);
    board.cards["card-2"].title = "Changed by AI";
    sendChat.mockResolvedValue({ reply: "Done.", board });
    await renderBoard();
    await clickButton("Edit First");
    await ask("Rename the other one");

    expect(await screen.findByText("Done.")).toBeInTheDocument();
    expect(screen.getByLabelText("Card title")).toHaveValue("First");
  });

  it("leaves the board alone when the AI changes nothing", async () => {
    sendChat.mockResolvedValue({ reply: "Hi.", board: null });
    await renderBoard();
    await ask("Hello");
    expect(await screen.findByText("Hi.")).toBeInTheDocument();
    expect(column().getByText("First")).toBeInTheDocument();
  });

  it("finishes saving first, and locks the board until the reply", async () => {
    const finishSave = holdNextSave();
    const { promise, resolve } =
      Promise.withResolvers<Awaited<ReturnType<typeof api.sendChat>>>();
    sendChat.mockReturnValue(promise);
    await renderBoard();
    await clickButton("Delete First");
    await ask("Hello");
    expect(sendChat).not.toHaveBeenCalled();
    expect(screen.getByTestId("board")).toHaveAttribute("inert");

    finishSave();
    await waitFor(() => expect(sendChat).toHaveBeenCalledWith("Hello", []));
    expect(screen.getByTestId("board")).toHaveAttribute("inert");

    resolve({ reply: "Hi.", board: null });
    await screen.findByText("Hi.");
    expect(screen.getByTestId("board")).not.toHaveAttribute("inert");
  });

  it("does not send the message when the save fails", async () => {
    const failSave = holdNextFailedSave();
    await renderBoard();
    await clickButton("Delete First");
    await ask("Hello");
    failSave();

    expect(await screen.findByText(/the message was not sent/)).toBeInTheDocument();
    expect(screen.getByText(/so it has been undone/)).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toHaveValue("Hello");
    expect(screen.getByText("First")).toBeInTheDocument();
    expect(sendChat).not.toHaveBeenCalled();
    expect(screen.getByTestId("board")).not.toHaveAttribute("inert");
  });

  it("unlocks the board after an error", async () => {
    sendChat.mockRejectedValue(new api.ApiError("The AI is busy."));
    await renderBoard();
    await ask("Hello");
    expect(await screen.findByText("The AI is busy.")).toBeInTheDocument();
    expect(screen.getByTestId("board")).not.toHaveAttribute("inert");
  });

  it("reports an expired session", async () => {
    sendChat.mockResolvedValue(null);
    await renderBoard();
    await ask("Hello");
    await waitFor(() => expect(onSessionExpired).toHaveBeenCalledOnce());
  });
});
