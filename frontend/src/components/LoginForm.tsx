import { useState, type FormEvent } from "react";
import { AccountFields } from "@/components/AccountFields";
import { ErrorText } from "@/components/ErrorText";
import { login, register, type User } from "@/lib/api";
import { primaryButtonClass } from "@/lib/styles";
import { useSubmit } from "@/lib/useSubmit";

type LoginFormProps = {
  onLogin: (user: User) => void;
};

export const LoginForm = ({ onLogin }: LoginFormProps) => {
  const [isNew, setIsNew] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const { error, isBusy, submit } = useSubmit();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit(async () =>
      onLogin(await (isNew ? register : login)(username, password))
    );
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_left,_rgba(32,157,215,0.2),_transparent_40%),radial-gradient(circle_at_bottom_right,_rgba(117,57,145,0.15),_transparent_40%)] px-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-5 rounded-[32px] border border-[var(--stroke)] bg-white p-8 shadow-[var(--shadow)]"
      >
        <div>
          <div className="h-2 w-10 rounded-full bg-[var(--accent-yellow)]" />
          <h1 className="mt-4 font-display text-3xl font-semibold text-[var(--navy-dark)]">
            Kanban Studio
          </h1>
          <p className="mt-2 text-sm text-[var(--gray-text)]">
            {isNew ? "Create an account to get started." : "Sign in to see your boards."}
          </p>
        </div>
        <AccountFields
          username={username}
          password={password}
          onUsernameChange={setUsername}
          onPasswordChange={setPassword}
          isNew={isNew}
        />
        <ErrorText message={error} />
        <button
          type="submit"
          disabled={isBusy}
          className={`w-full py-3 ${primaryButtonClass}`}
        >
          {isNew ? "Create account" : "Sign in"}
        </button>
        <button
          type="button"
          onClick={() => setIsNew(!isNew)}
          className="w-full text-sm font-semibold text-[var(--primary-blue)] hover:underline"
        >
          {isNew ? "I already have an account" : "I need an account"}
        </button>
      </form>
    </main>
  );
};
