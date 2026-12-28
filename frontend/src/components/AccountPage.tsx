import { useState, type FormEvent } from "react";
import { PasswordField } from "@/components/AccountFields";
import { ErrorText } from "@/components/ErrorText";
import { changePassword, type User } from "@/lib/api";
import { panelClass, primaryButtonClass } from "@/lib/styles";
import { useSubmit } from "@/lib/useSubmit";

export const AccountPage = ({ user }: { user: User }) => {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [isChanged, setIsChanged] = useState(false);
  const { error, isBusy, submit } = useSubmit();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setIsChanged(false);
    submit(async () => {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setIsChanged(true);
    });
  };

  return (
    <main className="mx-auto max-w-md space-y-6 px-6 py-10">
      <div>
        <h1 className="font-display text-3xl font-semibold">Account</h1>
        <p className="mt-2 text-sm text-[var(--gray-text)]">
          Signed in as {user.username}
          {user.isAdmin && ", an admin"}.
        </p>
      </div>
      <form onSubmit={handleSubmit} className={`space-y-5 ${panelClass}`}>
        <h2 className="font-display text-lg font-semibold">Change password</h2>
        <PasswordField
          label="Current password"
          value={current}
          onChange={setCurrent}
          isNew={false}
        />
        <PasswordField label="New password" value={next} onChange={setNext} isNew />
        <ErrorText message={error} />
        {isChanged && (
          <p role="status" className="text-sm font-medium">
            Your password is changed, and you are logged out everywhere else.
          </p>
        )}
        <button type="submit" disabled={isBusy} className={primaryButtonClass}>
          Change password
        </button>
      </form>
    </main>
  );
};
