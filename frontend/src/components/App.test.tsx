import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "@/components/App";
import { testBoard, testDetails, testUser } from "@/test/board";

const user = () => Response.json(testUser);
const unauthorized = () =>
  Response.json({ detail: "Incorrect username or password." }, { status: 401 });
const serverError = () => new Response(null, { status: 500 });
const done = () => new Response(null, { status: 204 });

// What the server answers to each request, such as "GET /api/me".
let answers: Record<string, () => Response | Promise<Response>>;
const fetchMock = vi.fn<typeof fetch>(
  async (path, init) => answers[`${init?.method} ${path}`]()
);

const submitLogin = async (username = "user", password = "password") => {
  await userEvent.type(await screen.findByLabelText("Username"), username);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

const findBoards = () => screen.findByRole("heading", { name: "Boards" });
const queryBoards = () => screen.queryByRole("heading", { name: "Boards" });
const goTo = (hash: string) =>
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });

beforeEach(() => {
  window.location.hash = "";
  fetchMock.mockClear();
  answers = {
    "GET /api/me": user,
    "GET /api/boards": () => Response.json([]),
    "GET /api/tasks": () => Response.json([]),
    "GET /api/users": () => Response.json([]),
    "GET /api/boards/1": () => Response.json(testDetails),
    "GET /api/boards/1/content": () =>
      Response.json(testBoard, { headers: { ETag: "tag-1" } }),
    "POST /api/login": user,
    "POST /api/logout": done,
  };
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("shows neither the boards nor the login form while loading", () => {
    answers["GET /api/me"] = () => new Promise(() => {});
    render(<App />);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(queryBoards()).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();
  });

  it("shows an error when the session check fails", async () => {
    answers["GET /api/me"] = serverError;
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the server"
    );
    expect(queryBoards()).not.toBeInTheDocument();
  });

  describe("when logged out", () => {
    beforeEach(() => {
      answers["GET /api/me"] = unauthorized;
    });

    it("logs in", async () => {
      render(<App />);
      await submitLogin();
      expect(await findBoards()).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledWith("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "user", password: "password" }),
      });
    });

    it("rejects wrong credentials, then allows another try", async () => {
      answers["POST /api/login"] = unauthorized;
      render(<App />);
      await submitLogin("user", "wrong");
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Incorrect username or password."
      );
      expect(queryBoards()).not.toBeInTheDocument();

      answers["POST /api/login"] = user;
      await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
      expect(await findBoards()).toBeInTheDocument();
    });

    it("shows an error when the server cannot be reached", async () => {
      answers["POST /api/login"] = () => Promise.reject(new TypeError());
      render(<App />);
      await submitLogin();
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Could not reach the server"
      );
      expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    });

    it("creates an account", async () => {
      answers["POST /api/register"] = () =>
        Response.json({ detail: "That username is taken." }, { status: 409 });
      render(<App />);
      await userEvent.click(
        await screen.findByRole("button", { name: "I need an account" })
      );
      await userEvent.type(screen.getByLabelText("Username"), "new");
      await userEvent.type(screen.getByLabelText("Password"), "password-1");
      const create = screen.getByRole("button", { name: "Create account" });
      await userEvent.click(create);
      expect(await screen.findByText("That username is taken.")).toBeInTheDocument();

      answers["POST /api/register"] = user;
      await userEvent.click(create);
      expect(await findBoards()).toBeInTheDocument();
    });
  });

  it("logs out, and forgets which page was open", async () => {
    window.location.hash = "#/account";
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Log out" }));
    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
    expect(window.location.hash).toBe("");
  });

  it("shows an error when logging out fails", async () => {
    answers["POST /api/logout"] = serverError;
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Log out" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(queryBoards()).not.toBeInTheDocument();
  });

  it("returns to the login form when the session expires", async () => {
    window.location.hash = "#/boards/1";
    render(<App />);
    const button = await screen.findByRole("button", { name: "Delete First" });
    answers["PUT /api/boards/1/content"] = unauthorized;
    answers["GET /api/boards/1/content"] = unauthorized;
    await userEvent.click(button);
    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
  });

  it("shows the page named in the address", async () => {
    answers["GET /api/me"] = () => Response.json({ ...testUser, isAdmin: true });
    window.location.hash = "#/boards/1";
    render(<App />);
    expect(await screen.findByTestId("column-col-backlog")).toBeInTheDocument();
    goTo("#/users");
    expect(screen.getByRole("heading", { name: "Users" })).toBeInTheDocument();
    goTo("#/account");
    expect(screen.getByRole("heading", { name: "Account" })).toBeInTheDocument();
    goTo("#/unknown");
    expect(await findBoards()).toBeInTheDocument();
  });

  it("follows the links at the top", async () => {
    render(<App />);
    await userEvent.click(await screen.findByRole("link", { name: "Account of user" }));
    expect(await screen.findByRole("heading", { name: "Account" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Boards" }));
    expect(await findBoards()).toBeInTheDocument();
  });

  it("hides user management from everyone but admins", async () => {
    window.location.hash = "#/users";
    render(<App />);
    expect(await findBoards()).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument();
  });
});
