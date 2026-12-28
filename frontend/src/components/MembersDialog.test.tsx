import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MembersDialog } from "@/components/MembersDialog";
import * as api from "@/lib/api";
import { testDetails, testUser } from "@/test/board";

vi.mock("@/lib/api", { spy: true });
const setMember = vi.mocked(api.setMember);
const removeMember = vi.mocked(api.removeMember);

const onChanged = vi.fn();

const open = (user = testUser, role: api.Role = "owner") =>
  render(
    <MembersDialog
      details={{ ...testDetails, role }}
      user={user}
      onChanged={onChanged}
      onClose={vi.fn()}
    />
  );

beforeEach(() => {
  vi.resetAllMocks();
  setMember.mockResolvedValue(new Response());
  removeMember.mockResolvedValue(new Response());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("MembersDialog", () => {
  it("adds a member", async () => {
    open();
    await userEvent.type(screen.getByLabelText("Username to add"), " Third ");
    await userEvent.selectOptions(screen.getByLabelText("Role"), "Can view");
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(setMember).toHaveBeenCalledExactlyOnceWith(1, "third", "viewer");
    await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
    expect(screen.getByLabelText("Username to add")).toHaveValue("");
  });

  it("says why a member could not be added", async () => {
    setMember.mockRejectedValue(new api.ApiError("There is no user with that name."));
    open();
    await userEvent.type(screen.getByLabelText("Username to add"), "nobody{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("There is no user");
    expect(screen.getByLabelText("Username to add")).toHaveValue("nobody");
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("changes roles and removes members", async () => {
    open();
    await userEvent.selectOptions(screen.getByLabelText("Role of other"), "Can view");
    expect(setMember).toHaveBeenCalledExactlyOnceWith(1, "other", "viewer");
    await userEvent.click(screen.getByRole("button", { name: "Remove other" }));
    expect(removeMember).toHaveBeenCalledExactlyOnceWith(1, "other");
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(2));
  });

  it("lets anyone but the owner leave, and change nothing else", async () => {
    vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    window.location.hash = "#/boards/1";
    open({ username: "other", isAdmin: false }, "editor");
    expect(screen.queryByLabelText("Username to add")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    const leave = screen.getByRole("button", { name: "Leave board" });
    await userEvent.click(leave);
    expect(removeMember).not.toHaveBeenCalled();
    await userEvent.click(leave);
    expect(removeMember).toHaveBeenCalledExactlyOnceWith(1, "other");
    await waitFor(() => expect(window.location.hash).toBe("#/"));
  });
});
