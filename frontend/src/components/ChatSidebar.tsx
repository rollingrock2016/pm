import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import clsx from "clsx";
import { ApiError, type ChatMessage } from "@/lib/api";

const EXAMPLES = [
  "What should I work on next?",
  "Add a card to Backlog to plan the team offsite",
  "Move everything in Review to Done",
];

type ChatSidebarProps = {
  isOpen: boolean;
  onClose: () => void;
  // Resolves to the AI's reply, or null if the session has expired.
  onSend: (message: string, history: ChatMessage[]) => Promise<string | null>;
};

export const ChatSidebar = ({ isOpen, onClose, onSend }: ChatSidebarProps) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [isWaiting, setIsWaiting] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages, isWaiting, isOpen]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || isWaiting) {
      return;
    }
    const history = messages;
    const withQuestion: ChatMessage[] = [...history, { role: "user", content }];
    setMessages(withQuestion);
    setDraft("");
    setError("");
    setIsWaiting(true);
    try {
      const reply = await onSend(content, history);
      if (reply !== null) {
        setMessages([...withQuestion, { role: "assistant", content: reply }]);
      }
    } catch (failure) {
      // Put the message back in the box, so it is easy to try again.
      setMessages(history);
      setDraft((current) => current || content);
      setError(
        failure instanceof ApiError
          ? failure.message
          : "Could not reach the server. Please try again."
      );
    }
    setIsWaiting(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(draft);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(draft);
    }
  };

  return (
    <aside
      hidden={!isOpen}
      aria-label="AI chat"
      className="fixed inset-x-0 bottom-0 flex h-[55dvh] flex-col rounded-t-[32px] border border-[var(--stroke)] bg-white shadow-[var(--shadow)] lg:inset-y-0 lg:left-auto lg:h-auto lg:w-[380px] lg:rounded-none"
    >
      <header className="flex items-start justify-between gap-3 border-b border-[var(--stroke)] px-6 py-5">
        <div>
          <div className="h-2 w-10 rounded-full bg-[var(--accent-yellow)]" />
          <h2 className="mt-3 font-display text-xl font-semibold text-[var(--navy-dark)]">
            AI assistant
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat"
          className="rounded-full border border-[var(--stroke)] px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--gray-text)] transition hover:text-[var(--navy-dark)]"
        >
          Close
        </button>
      </header>

      <div
        ref={logRef}
        role="log"
        aria-label="Conversation"
        className="flex flex-1 flex-col gap-3 overflow-y-auto px-6 py-5 text-sm leading-6"
      >
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-[var(--gray-text)]">
              Ask about your board, or have the AI add, edit, and move cards.
            </p>
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => send(example)}
                className="block w-full rounded-2xl border border-[var(--stroke)] px-4 py-3 text-left font-medium text-[var(--primary-blue)] transition hover:border-[var(--primary-blue)]"
              >
                {example}
              </button>
            ))}
          </div>
        )}
        {messages.map((message, index) => (
          <p
            key={index}
            className={clsx(
              "max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3",
              message.role === "user"
                ? "self-end rounded-br-md bg-[var(--navy-dark)] text-white"
                : "self-start rounded-bl-md bg-[var(--surface)] text-[var(--navy-dark)]"
            )}
          >
            <span className="sr-only">
              {message.role === "user" ? "You: " : "AI: "}
            </span>
            {message.content}
          </p>
        ))}
        {isWaiting && (
          <p className="animate-pulse self-start rounded-2xl rounded-bl-md bg-[var(--surface)] px-4 py-3 text-[var(--gray-text)]">
            Thinking...
          </p>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 border-t border-[var(--stroke)] px-6 py-5"
      >
        {error && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {error}
          </p>
        )}
        <textarea
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          aria-label="Message"
          placeholder="Ask about your board"
          rows={2}
          className="w-full resize-none rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm text-[var(--navy-dark)] outline-none transition focus:border-[var(--primary-blue)]"
        />
        <button
          type="submit"
          disabled={isWaiting || !draft.trim()}
          className="w-full rounded-full bg-[var(--secondary-purple)] px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </aside>
  );
};
