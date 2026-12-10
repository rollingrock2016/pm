"use client";

import { useCallback, useEffect, useState } from "react";
import { KanbanBoard } from "@/components/KanbanBoard";
import { LoginForm } from "@/components/LoginForm";
import { PageMessage } from "@/components/PageMessage";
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

  const showLogin = useCallback(
    () => setSession({ status: "ready", user: null }),
    []
  );

  const handleLogout = async () => {
    try {
      await logout();
      showLogin();
    } catch {
      setSession({ status: "error" });
    }
  };

  if (session.status === "loading") {
    return <PageMessage message="Loading..." />;
  }

  if (session.status === "error") {
    return (
      <PageMessage
        isError
        message="Could not reach the server. Refresh to try again."
      />
    );
  }

  if (!session.user) {
    return (
      <LoginForm onLogin={(user) => setSession({ status: "ready", user })} />
    );
  }

  return <KanbanBoard onLogout={handleLogout} onSessionExpired={showLogin} />;
};
