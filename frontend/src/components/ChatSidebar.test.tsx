import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ChatSidebar } from "@/components/ChatSidebar";
import { ApiError } from "@/lib/api";

const onSend = vi.fn();
const onClose = vi.fn();

const sidebar = (isOpen = true) => (
  <ChatSidebar isOpen={isOpen} onClose={onClose} onSend={onSend} />
);
const input = () => screen.getByLabelText("Message");
const sendButton = () => screen.getByRole("button", { name: "Send" });
const log = () => screen.getByRole("log");

beforeEach(() => {
  vi.resetAllMocks();
  onSend.mockResolvedValue("Reply");
});

describe("ChatSidebar", () => {
  it("sends a message and shows the reply", async () => {
    render(sidebar());
    expect(input()).toHaveFocus();
    await userEvent.type(input(), "  Hello ");
    await userEvent.click(sendButton());

    expect(onSend).toHaveBeenCalledExactlyOnceWith("Hello", []);
    expect(await screen.findByText("Reply")).toBeInTheDocument();
    expect(log()).toHaveTextContent("You: HelloAI: Reply");
    expect(input()).toHaveValue("");
  });

  it("sends the earlier conversation with each message", async () => {
    render(sidebar());
    await userEvent.type(input(), "One{Enter}");
    await screen.findByText("Reply");
    await userEvent.type(input(), "Two{Enter}");

    expect(onSend).toHaveBeenLastCalledWith("Two", [
      { role: "user", content: "One" },
      { role: "assistant", content: "Reply" },
    ]);
  });

  it("adds a line on Shift+Enter instead of sending", async () => {
    render(sidebar());
    await userEvent.type(input(), "One{Shift>}{Enter}{/Shift}Two");
    expect(input()).toHaveValue("One\nTwo");
    expect(onSend).not.toHaveBeenCalled();
  });

  it("does not send a blank message", async () => {
    render(sidebar());
    await userEvent.type(input(), "   {Enter}");
    expect(sendButton()).toBeDisabled();
    expect(onSend).not.toHaveBeenCalled();
  });

  it("sends an example", async () => {
    render(sidebar());
    await userEvent.click(
      screen.getByRole("button", { name: "What should I work on next?" })
    );
    expect(onSend).toHaveBeenCalledWith("What should I work on next?", []);
  });

  it("shows that it is waiting, and sends nothing more meanwhile", async () => {
    const { promise, resolve } = Promise.withResolvers<string>();
    onSend.mockReturnValue(promise);
    render(sidebar());
    await userEvent.type(input(), "One{Enter}");
    expect(screen.getByText("Thinking...")).toBeInTheDocument();

    await userEvent.type(input(), "Two{Enter}");
    expect(onSend).toHaveBeenCalledOnce();

    resolve("Reply");
    await screen.findByText("Reply");
    expect(screen.queryByText("Thinking...")).not.toBeInTheDocument();
    expect(input()).toHaveValue("Two");
  });

  it.each([
    [new ApiError("The AI is busy."), "The AI is busy."],
    [new TypeError("Failed to fetch"), "Could not reach the server."],
  ])("shows an error and keeps the message to try again: %s", async (error, text) => {
    onSend.mockRejectedValueOnce(error);
    render(sidebar());
    await userEvent.type(input(), "Hello{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(input()).toHaveValue("Hello");
    expect(log()).not.toHaveTextContent("You: Hello");

    await userEvent.click(sendButton());
    expect(await screen.findByText("Reply")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onSend).toHaveBeenLastCalledWith("Hello", []);
  });

  it("keeps the conversation when closed and reopened", async () => {
    const { rerender } = render(sidebar());
    await userEvent.type(input(), "Hello{Enter}");
    await screen.findByText("Reply");
    await userEvent.click(screen.getByRole("button", { name: "Close chat" }));
    expect(onClose).toHaveBeenCalledOnce();

    rerender(sidebar(false));
    expect(screen.getByText("Reply")).not.toBeVisible();
    rerender(sidebar());
    expect(screen.getByText("Reply")).toBeVisible();
  });
});
