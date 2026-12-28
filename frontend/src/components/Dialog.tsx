import { useEffect, useId, useRef, type ReactNode } from "react";
import { secondaryButtonClass } from "@/lib/styles";

type DialogProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
};

// A window over the page. The browser keeps the focus inside it.
export const Dialog = ({ title, onClose, children }: DialogProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // The Escape key.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[min(640px,calc(100vw-2rem))] overflow-y-auto rounded-3xl bg-white p-6 text-[var(--navy-dark)] shadow-[var(--shadow)] backdrop:bg-[rgba(3,33,71,0.45)] sm:p-8"
    >
      <header className="mb-6 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="h-2 w-10 rounded-full bg-[var(--accent-yellow)]" />
          <h2
            id={titleId}
            className="mt-3 font-display text-xl font-semibold break-words"
          >
            {title}
          </h2>
        </div>
        <button type="button" onClick={onClose} className={secondaryButtonClass}>
          Close
        </button>
      </header>
      {children}
    </dialog>
  );
};
