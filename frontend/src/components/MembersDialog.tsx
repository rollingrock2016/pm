import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/Dialog";
import { ErrorText } from "@/components/ErrorText";
import {
  removeMember,
  setMember,
  type BoardDetails,
  type Role,
  type User,
} from "@/lib/api";
import {
  inputClass,
  primaryButtonClass,
  quietButtonClass,
} from "@/lib/styles";
import { useSubmit } from "@/lib/useSubmit";

type MembersDialogProps = {
  details: BoardDetails;
  user: User;
  // Reloads the board's details.
  onChanged: () => Promise<void>;
  onClose: () => void;
};

type RoleSelectProps = {
  label: string;
  value: Role;
  disabled?: boolean;
  onChange: (role: Role) => void;
};

const RoleSelect = ({ label, value, disabled, onChange }: RoleSelectProps) => (
  <select
    aria-label={label}
    value={value}
    disabled={disabled}
    onChange={(event) => onChange(event.target.value as Role)}
    className={inputClass}
  >
    <option value="editor">Can edit</option>
    <option value="viewer">Can view</option>
  </select>
);

export const MembersDialog = ({
  details,
  user,
  onChanged,
  onClose,
}: MembersDialogProps) => {
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<Role>("editor");
  const { error, isBusy, submit } = useSubmit();
  const isOwner = details.role === "owner";

  const change = (action: () => Promise<unknown>) =>
    submit(async () => {
      await action();
      await onChanged();
    });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    change(async () => {
      await setMember(details.id, username.trim().toLowerCase(), role);
      setUsername("");
    });
  };

  const handleLeave = () => {
    if (window.confirm(`Leave "${details.name}"? Only its owner can add you again.`)) {
      submit(async () => {
        await removeMember(details.id, user.username);
        window.location.hash = "#/";
      });
    }
  };

  return (
    <Dialog title="Members" onClose={onClose}>
      <ul className="divide-y divide-[var(--stroke)]">
        {details.members.map((member) => (
          <li
            key={member.username}
            data-testid={`member-${member.username}`}
            className="flex flex-wrap items-center gap-3 py-3 text-sm"
          >
            <span className="mr-auto font-semibold break-all">{member.username}</span>
            {isOwner && member.role !== "owner" ? (
              <>
                <RoleSelect
                  label={`Role of ${member.username}`}
                  value={member.role}
                  disabled={isBusy}
                  onChange={(next) =>
                    change(() => setMember(details.id, member.username, next))
                  }
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    change(() => removeMember(details.id, member.username))
                  }
                  aria-label={`Remove ${member.username}`}
                  className={quietButtonClass}
                >
                  Remove
                </button>
              </>
            ) : (
              <span className="text-[var(--gray-text)] capitalize">{member.role}</span>
            )}
            {!isOwner && member.username === user.username && (
              <button
                type="button"
                disabled={isBusy}
                onClick={handleLeave}
                className={quietButtonClass}
              >
                Leave board
              </button>
            )}
          </li>
        ))}
      </ul>
      {isOwner && (
        <form onSubmit={handleSubmit} className="mt-6 flex flex-wrap gap-3">
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Username"
            aria-label="Username to add"
            className={`min-w-40 flex-1 ${inputClass}`}
            required
          />
          <RoleSelect label="Role" value={role} onChange={setRole} />
          <button type="submit" disabled={isBusy} className={primaryButtonClass}>
            Add
          </button>
        </form>
      )}
      <div className="mt-4">
        <ErrorText message={error} />
      </div>
    </Dialog>
  );
};
