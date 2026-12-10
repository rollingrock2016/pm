import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "@/components/App";
import { testBoard } from "@/test/board";

const user = () => Response.json({ username: "user" });
const board = () => Response.json(testBoard);
const unauthorized = () => new Response(null, { status: 401 });
const serverError = () => new Response(null, { status: 500 });

const fetchMock = vi.fn<typeof fetch>();

// Queues one response per request, in order.
const respondWith = (...responses: Response[]) =>
  responses.forEach((response) => fetchMock.mockResolvedValueOnce(response));

const submitLogin = async (username = "user", password = "password") => {
  await userEvent.type(await screen.findByLabelText("Username"), username);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

const findBoard = () => screen.findByTestId("column-col-backlog");
const queryBoard = () => screen.queryByTestId("column-col-backlog");

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("shows neither the board nor the login form while loading", () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    render(<App />);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
    expect(queryBoard()).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Username")).not.toBeInTheDocument();
  });

  it("shows the login form when logged out", async () => {
    respondWith(unauthorized());
    render(<App />);
    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
    expect(queryBoard()).not.toBeInTheDocument();
  });

  it("shows the board when already logged in", async () => {
    respondWith(user(), board());
    render(<App />);
    expect(await findBoard()).toBeInTheDocument();
  });

  it("shows an error when the session check fails", async () => {
    respondWith(serverError());
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the server"
    );
    expect(queryBoard()).not.toBeInTheDocument();
  });

  it("logs in", async () => {
    respondWith(unauthorized(), user(), board());
    render(<App />);
    await submitLogin();

    expect(await findBoard()).toBeInTheDocument();
    const [path, init] = fetchMock.mock.calls[1];
    expect(path).toBe("/api/login");
    expect(JSON.parse(init?.body as string)).toEqual({
      username: "user",
      password: "password",
    });
  });

  it("rejects wrong credentials, then allows another try", async () => {
    respondWith(unauthorized(), unauthorized(), user(), board());
    render(<App />);
    await submitLogin("user", "wrong");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Incorrect username or password."
    );
    expect(queryBoard()).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await findBoard()).toBeInTheDocument();
  });

  it("shows an error when the login request fails", async () => {
    respondWith(unauthorized());
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<App />);
    await submitLogin();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the server"
    );
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("logs out", async () => {
    respondWith(user(), board(), new Response(null, { status: 204 }));
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
    expect(queryBoard()).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith("/api/logout", { method: "POST" });
  });

  it("shows an error when logging out fails", async () => {
    respondWith(user(), board(), serverError());
    render(<App />);
    await userEvent.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(queryBoard()).not.toBeInTheDocument();
  });

  it("returns to the login form when the session expires", async () => {
    respondWith(user(), board(), unauthorized());
    render(<App />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Delete First" })
    );

    expect(await screen.findByLabelText("Username")).toBeInTheDocument();
    expect(queryBoard()).not.toBeInTheDocument();
  });
});
