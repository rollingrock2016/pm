import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AccountPage } from "@/components/AccountPage";
import { UsersPage } from "@/components/UsersPage";
import * as api from "@/lib/api";
import { testUser } from "@/test/board";

vi.mock("@/lib/api", { spy: true });
const getUsers = vi.mocked(api.getUsers);
const updateUser = vi.mocked(api.updateUser);
const deleteUser = vi.mocked(api.deleteUser);

const row = async (username: string) =>
  within(await screen.findByTestId(`user-${username}`));

beforeEach(() => {
  vi.resetAllMocks();
  getUsers.mockResolvedValue([
    { username: "admin", isAdmin: true, boardCount: 1 },
    { username: "other", isAdmin: false, boardCount: 2 },
  ]);
  updateUser.mockResolvedValue(new Response());
  deleteUser.mockResolvedValue(new Response());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("UsersPage", () => {
  const show = () => render(<UsersPage user={{ username: "admin", isAdmin: true }} />);

  it("lists users, without actions on your own account", async () => {
    show();
    const own = await row("admin");
    expect(own.getByText("Admin")).toBeInTheDocument();
    expect(own.queryByRole("button")).not.toBeInTheDocument();
    expect((await row("other")).getAllByRole("button")).toHaveLength(3);
  });

  it("adds a user", async () => {
    const createUser = vi.mocked(api.createUser).mockResolvedValue(new Response());
    show();
    await row("other");
    await userEvent.type(screen.getByLabelText("Username"), "new");
    await userEvent.type(screen.getByLabelText("Password"), "password-1");
    await userEvent.click(screen.getByLabelText("Can manage users"));
    await userEvent.click(screen.getByRole("button", { name: "Add user" }));
    expect(createUser).toHaveBeenCalledExactlyOnceWith("new", "password-1", true);
    await waitFor(() => expect(getUsers).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText("Username")).toHaveValue("");
  });

  it("makes an admin", async () => {
    show();
    await userEvent.click((await row("other")).getByText("Make admin"));
    expect(updateUser).toHaveBeenCalledExactlyOnceWith("other", { isAdmin: true });
    await waitFor(() => expect(getUsers).toHaveBeenCalledTimes(2));
  });

  it("resets a password", async () => {
    show();
    await userEvent.click((await row("other")).getByText("Reset password"));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.type(dialog.getByLabelText("New password"), "password-2");
    await userEvent.click(dialog.getByRole("button", { name: "Reset password" }));
    expect(updateUser).toHaveBeenCalledExactlyOnceWith("other", {
      password: "password-2",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("deletes a user only once confirmed, and warns about their boards", async () => {
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    show();
    const button = (await row("other")).getByText("Delete");
    await userEvent.click(button);
    expect(confirm.mock.lastCall![0]).toContain("deletes the 2 boards they own");
    expect(deleteUser).not.toHaveBeenCalled();
    await userEvent.click(button);
    expect(deleteUser).toHaveBeenCalledExactlyOnceWith("other");
  });

  it("shows why something failed", async () => {
    updateUser.mockRejectedValue(new api.ApiError("There is no user with that name."));
    show();
    await userEvent.click((await row("other")).getByText("Make admin"));
    expect(await screen.findByRole("alert")).toHaveTextContent("There is no user");
  });
});

describe("AccountPage", () => {
  it("changes the password", async () => {
    const change = vi.mocked(api.changePassword);
    change.mockRejectedValueOnce(new api.ApiError("The current password is wrong."));
    change.mockResolvedValueOnce(new Response());
    render(<AccountPage user={testUser} />);
    await userEvent.type(screen.getByLabelText("Current password"), "password");
    await userEvent.type(screen.getByLabelText("New password"), "password-2");
    const button = screen.getByRole("button", { name: "Change password" });
    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("is wrong");

    await userEvent.click(button);
    expect(change).toHaveBeenLastCalledWith("password", "password-2");
    expect(await screen.findByRole("status")).toHaveTextContent("is changed");
    expect(screen.getByLabelText("New password")).toHaveValue("");
  });
});
