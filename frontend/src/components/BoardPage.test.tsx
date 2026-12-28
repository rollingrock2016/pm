import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BoardPage } from "@/components/BoardPage";
import * as api from "@/lib/api";
import type { BoardData } from "@/lib/kanban";
import { REFRESH_MS } from "@/lib/useBoard";
import { makeCard, testBoard, testDetails, testUser } from "@/test/board";

vi.mock("@/lib/api", { spy: true });
const getBoard = vi.mocked(api.getBoard);
const saveBoard = vi.mocked(api.saveBoard);
const sendChat = vi.mocked(api.sendChat);

const getBoardDetails = vi.mocked(api.getBoardDetails);

const onLogout = vi.fn();

const startRender = () =>
  render(<BoardPage boardId={1} user={testUser} onLogout={onLogout} />);

const saved = (board: BoardData = testBoard, tag = "tag-1") => ({ board, tag });
const conflict = () => new api.ApiError("Changed somewhere else.", 409);

const renderBoard = async () => {
  startRender();
  await screen.findByTestId("column-col-backlog");
};

const column = (id = "col-backlog") => within(screen.getByTestId(`column-${id}`));
const clickButton = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));
const titleInput = () => column().getByLabelText("Column title");
const lastSave = () => saveBoard.mock.lastCall![1].board;

// Makes the next save wait until the returned function is called.
const holdNextSave = () => {
  const { promise, resolve } = Promise.withResolvers<string>();
  saveBoard.mockReturnValueOnce(promise);
  return () => resolve("tag-2");
};

// Makes the next save wait until the returned function is called, then fail.
const holdNextFailedSave = () => {
  const { promise, reject } = Promise.withResolvers<string>();
  saveBoard.mockReturnValueOnce(promise);
  return () => reject(new Error());
};

beforeEach(() => {
  vi.resetAllMocks();
  getBoard.mockResolvedValue(saved());
  getBoardDetails.mockResolvedValue(testDetails);
  saveBoard.mockResolvedValue("tag-2");
  vi.mocked(api.getComments).mockResolvedValue([]);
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
      "Could not load this board"
    );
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
    expect(lastSave().cards[id]).toEqual(
      makeCard(id, "New", { details: "Notes" })
    );
  });

  it("saves a card without details as it is, and says so on screen", async () => {
    await renderBoard();
    await userEvent.click(column().getByRole("button", { name: "Add a card" }));
    await userEvent.type(screen.getByPlaceholderText("Card title"), "New");
    await clickButton("Add card");

    expect(column().getByText("No details yet.")).toBeInTheDocument();
    const id = lastSave().columns[0].cardIds[2];
    expect(lastSave().cards[id].details).toBe("");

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
        "card-1": makeCard("card-1", "Changed", { details: "" }),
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
    const { promise, resolve } = Promise.withResolvers<api.SavedBoard>();
    getBoard.mockReturnValueOnce(promise);
    saveBoard.mockRejectedValueOnce(new Error());
    await clickButton("Delete First");
    await screen.findByRole("alert");
    expect(screen.getByTestId("board")).toHaveAttribute("inert");

    // jsdom does not enforce inert, so this stands in for a drag finishing.
    await clickButton("Delete Second");
    resolve(saved());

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

    expect(await screen.findByText(/Could not load this board/)).toBeInTheDocument();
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
    sendChat.mockResolvedValue({ reply: "Done.", saved: saved(board, "tag-3") });
    await renderBoard();
    await ask("Rename it");

    expect(await screen.findByText("Done.")).toBeInTheDocument();
    expect(column().getByText("Changed by AI")).toBeInTheDocument();
    expect(saveBoard).not.toHaveBeenCalled();
  });

  it("leaves the board alone when the AI changes nothing", async () => {
    sendChat.mockResolvedValue({ reply: "Hi.", saved: null });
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
    await waitFor(() => expect(sendChat).toHaveBeenCalledWith(1, "Hello", []));
    expect(screen.getByTestId("board")).toHaveAttribute("inert");

    resolve({ reply: "Hi.", saved: null });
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
});

describe("changes made by others", () => {
  // The board after someone else added a card and renamed the first one.
  const theirs = structuredClone(testBoard);
  theirs.cards["card-9"] = makeCard("card-9", "Theirs");
  theirs.columns[4].cardIds = ["card-9"];
  theirs.cards["card-1"].title = "Renamed";

  it("makes the user's change again on top of theirs", async () => {
    await renderBoard();
    saveBoard.mockRejectedValueOnce(conflict());
    getBoard.mockResolvedValue(saved(theirs, "tag-theirs"));
    await clickButton("Delete Second");

    expect(await screen.findByText("Theirs")).toBeInTheDocument();
    expect(screen.getByText("Renamed")).toBeInTheDocument();
    expect(screen.queryByText("Second")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(saveBoard).toHaveBeenCalledTimes(2);
    expect(saveBoard.mock.lastCall![1].tag).toBe("tag-theirs");
    expect(Object.keys(lastSave().cards)).toEqual(["card-1", "card-3", "card-9"]);
  });

  it("changes only the fields that the user edited", async () => {
    await renderBoard();
    await clickButton("Edit First");
    await userEvent.selectOptions(screen.getByLabelText("Priority"), "high");
    saveBoard.mockRejectedValueOnce(conflict());
    getBoard.mockResolvedValue(saved(theirs, "tag-theirs"));
    await clickButton("Save");

    await screen.findByText("Renamed");
    expect(lastSave().cards["card-1"]).toEqual(
      makeCard("card-1", "Renamed", { details: "First details", priority: "high" })
    );
  });

  it("gives up after too many conflicts in a row", async () => {
    await renderBoard();
    saveBoard.mockRejectedValue(conflict());
    await clickButton("Delete First");
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be saved");
    expect(saveBoard).toHaveBeenCalledTimes(6);
    expect(await screen.findByText("First")).toBeInTheDocument();
  });

  describe("while the page is open", () => {
    // Not userEvent, which waits for real time to pass.
    const deleteFirst = () =>
      fireEvent.click(screen.getByRole("button", { name: "Delete First" }));
    const wait = () => act(() => vi.advanceTimersByTimeAsync(REFRESH_MS));

    beforeEach(async () => {
      vi.useFakeTimers();
      startRender();
      await act(() => vi.advanceTimersByTimeAsync(0));
      getBoard.mockResolvedValue(saved(theirs, "tag-theirs"));
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("shows them", async () => {
      expect(screen.queryByText("Theirs")).not.toBeInTheDocument();
      await wait();
      expect(screen.getByText("Theirs")).toBeInTheDocument();
      expect(saveBoard).not.toHaveBeenCalled();
    });

    it("waits for a save to finish first", async () => {
      const finishSave = holdNextSave();
      deleteFirst();
      await wait();
      expect(getBoard).toHaveBeenCalledOnce();

      finishSave();
      await act(() => vi.advanceTimersByTimeAsync(0));
      await wait();
      expect(getBoard).toHaveBeenCalledTimes(2);
    });

    it("ignores an older board that arrives after a save", async () => {
      const { promise, resolve } = Promise.withResolvers<api.SavedBoard>();
      getBoard.mockReturnValueOnce(promise);
      await wait();
      deleteFirst();
      resolve(saved());
      await act(() => vi.advanceTimersByTimeAsync(0));
      expect(screen.queryByText("First")).not.toBeInTheDocument();
    });

    it("carries on after a failure, but not once the board is gone", async () => {
      getBoard.mockRejectedValueOnce(new TypeError());
      await wait();
      expect(screen.getByText("First")).toBeInTheDocument();

      getBoard.mockRejectedValueOnce(new api.ApiError("Gone.", 404));
      await wait();
      expect(screen.getByRole("alert")).toHaveTextContent("Could not load this board");
    });
  });
});

describe("filters", () => {
  it("shows only matching cards, until cleared", async () => {
    await renderBoard();
    await userEvent.type(screen.getByLabelText("Search cards"), "first");
    expect(screen.getAllByTestId(/^card-/)).toHaveLength(1);
    expect(column().getByText("1 of 2 cards")).toBeInTheDocument();
    expect(column("col-review").getByText("No matching cards")).toBeInTheDocument();

    await clickButton("Clear filters");
    expect(screen.getAllByTestId(/^card-/)).toHaveLength(3);
    expect(saveBoard).not.toHaveBeenCalled();
  });

  it("keeps hidden cards when saving, and shows a new card", async () => {
    await renderBoard();
    await userEvent.type(screen.getByLabelText("Search cards"), "first");
    await userEvent.click(column().getByRole("button", { name: "Add a card" }));
    await userEvent.type(screen.getByPlaceholderText("Card title"), "New");
    await clickButton("Add card");

    expect(column().getByText("New")).toBeInTheDocument();
    expect(lastSave().columns[0].cardIds).toHaveLength(3);
    expect(screen.getByLabelText("Search cards")).toHaveValue("");
  });
});

describe("the board's name", () => {
  it("can be changed by its owner", async () => {
    const rename = vi.mocked(api.renameBoard).mockResolvedValue(new Response());
    await renderBoard();
    getBoardDetails.mockResolvedValue({ ...testDetails, name: "Launch 2" });
    await userEvent.type(screen.getByLabelText("Board name"), " 2{Enter}");
    expect(rename).toHaveBeenCalledExactlyOnceWith(1, "Launch 2");
    await waitFor(() =>
      expect(screen.getByLabelText("Board name")).toHaveValue("Launch 2")
    );
  });

  it("goes back when it cannot be saved", async () => {
    vi.mocked(api.renameBoard).mockRejectedValue(new api.ApiError("Not allowed."));
    await renderBoard();
    await userEvent.type(screen.getByLabelText("Board name"), " 2{Enter}");
    expect(await screen.findByText("Not allowed.")).toBeInTheDocument();
    expect(screen.getByLabelText("Board name")).toHaveValue("Launch");
  });
});

describe("roles", () => {
  it("lets viewers look, but not change anything", async () => {
    getBoardDetails.mockResolvedValue({ ...testDetails, role: "viewer" });
    await renderBoard();
    expect(screen.getByText(/You can view this board/)).toBeInTheDocument();
    expect(titleInput()).toHaveAttribute("readonly");
    expect(screen.getByLabelText("Board name")).toHaveAttribute("readonly");
    for (const name of [/^Delete/, /^Edit/, "Add a card", "Ask AI"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
    expect(screen.getByTestId("card-card-1")).not.toHaveAttribute("tabindex");

    await clickButton("Open First");
    expect(screen.getByLabelText("Details")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Add a comment")).not.toBeInTheDocument();
  });

  it("does not let editors rename the board", async () => {
    getBoardDetails.mockResolvedValue({ ...testDetails, role: "editor" });
    await renderBoard();
    expect(screen.getByLabelText("Board name")).toHaveAttribute("readonly");
    expect(titleInput()).not.toHaveAttribute("readonly");
  });
});

it("lists the board's activity, after saving", async () => {
  const getActivity = vi.mocked(api.getActivity).mockResolvedValue([
    { id: 2, username: "user", byAi: true, text: 'deleted "A"', createdAt: "2027-01-01T10:00:00Z" },
    { id: 1, username: null, byAi: false, text: 'deleted "B"', createdAt: "2027-01-01T09:00:00Z" },
  ]);
  const finishSave = holdNextSave();
  await renderBoard();
  await clickButton("Delete First");
  await clickButton("Activity");
  expect(getActivity).not.toHaveBeenCalled();

  finishSave();
  const dialog = within(await screen.findByRole("dialog", { name: "Activity" }));
  const items = await dialog.findAllByRole("listitem");
  expect(items[0]).toHaveTextContent('user (AI) deleted "A"');
  expect(items[1]).toHaveTextContent('Deleted user deleted "B"');
  await userEvent.click(dialog.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
