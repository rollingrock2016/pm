import { useState } from "react";
import clsx from "clsx";

type EditableTitleProps = {
  title: string;
  label: string;
  canEdit: boolean;
  onRename: (title: string) => void;
  maxLength?: number;
  className: string;
};

// A title that is edited in place. It is saved on Enter, or on leaving the field.
export const EditableTitle = ({
  title,
  label,
  canEdit,
  onRename,
  maxLength,
  className,
}: EditableTitleProps) => {
  const [draft, setDraft] = useState<string | null>(null);

  const finish = () => {
    const next = draft?.trim();
    if (next && next !== title) {
      onRename(next);
    }
    setDraft(null);
  };

  return (
    <input
      value={draft ?? title}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.currentTarget.blur();
        }
      }}
      readOnly={!canEdit}
      maxLength={maxLength}
      aria-label={label}
      className={clsx(
        "w-full border-b-2 border-transparent bg-transparent font-display font-semibold text-[var(--navy-dark)] outline-none transition",
        canEdit && "focus:border-[var(--primary-blue)]",
        className
      )}
    />
  );
};
