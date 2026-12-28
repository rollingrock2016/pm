import { useState, type FormEvent } from "react";
import { AccountFields, PasswordField } from "@/components/AccountFields";
import { Dialog } from "@/components/Dialog";
import { ErrorText } from "@/components/ErrorText";
import {
  createUser,
  deleteUser,
  getUsers,
  updateUser,
  type User,
  type UserSummary,
} from "@/lib/api";
import { panelClass, primaryButtonClass, quietButtonClass } from "@/lib/styles";
import { useLoad } from "@/lib/useLoad";
import { useSubmit } from "@/lib/useSubmit";

const NewUserForm = ({ onCreated }: { onCreated: () => Promise<void> }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const { error, isBusy, submit } = useSubmit();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(async () => {
      await createUser(username, password, isAdmin);
      setUsername("");
      setPassword("");
      setIsAdmin(false);
      await onCreated();
    });
  };

  return (
    <form onSubmit={handleSubmit} className={`space-y-4 ${panelClass}`}>
      <h2 className="font-display text-lg font-semibold">Add a user</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <AccountFields
          username={username}
          password={password}
          onUsernameChange={setUsername}
          onPasswordChange={setPassword}
          isNew
        />
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={isAdmin}
          onChange={(event) => setIsAdmin(event.target.checked)}
        />
        Can manage users
      </label>
      <ErrorText message={error} />
      <button type="submit" disabled={isBusy} className={primaryButtonClass}>
        Add user
      </button>
    </form>
  );
};

type ResetPasswordDialogProps = { username: string; onClose: () => void };

const ResetPasswordDialog = ({ username, onClose }: ResetPasswordDialogProps) => {
  const [password, setPassword] = useState("");
  const { error, isBusy, submit } = useSubmit();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(async () => {
      await updateUser(username, { password });
      onClose();
    });
  };

  return (
    <Dialog title={`Reset the password of ${username}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <PasswordField
          label="New password"
          value={password}
          onChange={setPassword}
          isNew
        />
        <p className="text-sm text-[var(--gray-text)]">
          This logs {username} out everywhere.
        </p>
        <ErrorText message={error} />
        <button type="submit" disabled={isBusy} className={primaryButtonClass}>
          Reset password
        </button>
      </form>
    </Dialog>
  );
};

export const UsersPage = ({ user }: { user: User }) => {
  const { data: users, error: loadError, reload } = useLoad(getUsers);
  const { error, isBusy, submit } = useSubmit();
  const [resetting, setResetting] = useState<string | null>(null);

  const handleDelete = ({ username, boardCount }: UserSummary) => {
    const boards =
      boardCount === 0
        ? "They own no boards."
        : `This also deletes the ${boardCount === 1 ? "board" : `${boardCount} boards`} they own, for everyone.`;
    if (window.confirm(`Delete ${username}? ${boards} This cannot be undone.`)) {
      submit(async () => {
        await deleteUser(username);
        await reload();
      });
    }
  };

  const handleAdmin = ({ username, isAdmin }: UserSummary) =>
    submit(async () => {
      await updateUser(username, { isAdmin: !isAdmin });
      await reload();
    });

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-6 py-10">
      <h1 className="font-display text-3xl font-semibold">Users</h1>
      <ErrorText message={loadError || error} />
      {users && (
        <div className={`overflow-x-auto ${panelClass}`}>
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.15em] text-[var(--gray-text)]">
              <tr>
                <th className="pb-3 pr-4">Username</th>
                <th className="pb-3 pr-4">Role</th>
                <th className="pb-3 pr-4">Boards</th>
                <th className="pb-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((each) => (
                <tr
                  key={each.username}
                  data-testid={`user-${each.username}`}
                  className="border-t border-[var(--stroke)]"
                >
                  <td className="py-3 pr-4 font-semibold">{each.username}</td>
                  <td className="py-3 pr-4">{each.isAdmin ? "Admin" : "User"}</td>
                  <td className="py-3 pr-4">{each.boardCount}</td>
                  <td className="py-3 text-right whitespace-nowrap">
                    {each.username === user.username ? (
                      <span className="text-xs text-[var(--gray-text)]">You</span>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAdmin(each)}
                          className={quietButtonClass}
                        >
                          {each.isAdmin ? "Remove admin" : "Make admin"}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setResetting(each.username)}
                          className={quietButtonClass}
                        >
                          Reset password
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(each)}
                          className={quietButtonClass}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <NewUserForm onCreated={reload} />
      {resetting && (
        <ResetPasswordDialog
          username={resetting}
          onClose={() => setResetting(null)}
        />
      )}
    </main>
  );
};
