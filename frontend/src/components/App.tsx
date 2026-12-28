"use client";

import { useCallback, useEffect, useState } from "react";
import { AccountPage } from "@/components/AccountPage";
import { BoardPage } from "@/components/BoardPage";
import { Dashboard } from "@/components/Dashboard";
import { LoginForm } from "@/components/LoginForm";
import { PageMessage } from "@/components/PageMessage";
import { TopBar } from "@/components/TopBar";
import { UsersPage } from "@/components/UsersPage";
import { getMe, logout, onSessionExpired, type User } from "@/lib/api";
import { useRoute } from "@/lib/route";

type Session =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; user: User | null };

export const App = () => {
  const [session, setSession] = useState<Session>({ status: "loading" });
  const route = useRoute();

  const showLogin = useCallback(
    () => setSession({ status: "ready", user: null }),
    []
  );

  useEffect(() => {
    onSessionExpired(showLogin);
    getMe().then(
      (user) => setSession({ status: "ready", user }),
      () => setSession({ status: "error" })
    );
  }, [showLogin]);

  const handleLogout = async () => {
    try {
      await logout();
      // Whoever logs in next may not be able to see the same page.
      window.location.hash = "";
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

  const { user } = session;
  if (!user) {
    return (
      <LoginForm onLogin={(user) => setSession({ status: "ready", user })} />
    );
  }

  if (route.page === "board") {
    return (
      <BoardPage
        // A new page for each board, so nothing carries over from the last one.
        key={route.boardId}
        boardId={route.boardId}
        user={user}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <>
      <TopBar user={user} onLogout={handleLogout} />
      {route.page === "users" && user.isAdmin ? (
        <UsersPage user={user} />
      ) : route.page === "account" ? (
        <AccountPage user={user} />
      ) : (
        <Dashboard />
      )}
    </>
  );
};
