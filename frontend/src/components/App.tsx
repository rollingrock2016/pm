"use client";

import { useEffect, useState } from "react";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LoginForm } from "@/components/LoginForm";
import { getMe, logout, type User } from "@/lib/api";

type Session =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; user: User | null };

export const App = () => {
  const [session, setSession] = useState<Session>({ status: "loading" });

  useEffect(() => {
    getMe().then(
      (user) => setSession({ status: "ready", user }),
      () => setSession({ status: "error" })
    );
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      setSession({ status: "ready", user: null });
    } catch {
      setSession({ status: "error" });
    }
  };

  if (session.status !== "ready") {
    return (
      <main className="flex min-h-screen items-center justify-center text-sm text-[var(--gray-text)]">
        {session.status === "loading" ? (
          <p>Loading...</p>
        ) : (
          <p role="alert">Could not reach the server. Refresh to try again.</p>
        )}
      </main>
    );
  }

  if (!session.user) {
    return (
      <LoginForm onLogin={(user) => setSession({ status: "ready", user })} />
    );
  }

  return <KanbanBoard onLogout={handleLogout} />;
};
