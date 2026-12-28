import type { MouseEvent } from "react";
import type { User } from "@/lib/api";
import { secondaryButtonClass } from "@/lib/styles";

type TopBarProps = {
  user: User;
  onLogout: () => void;
  // Resolves to whether the page can be left, such as once changes are saved.
  canLeave?: () => Promise<boolean>;
};

const linkClass =
  "text-sm font-semibold text-[var(--navy-dark)] transition hover:text-[var(--primary-blue)]";

export const TopBar = ({
  user,
  onLogout,
  canLeave = async () => true,
}: TopBarProps) => {
  const handleLink = async (event: MouseEvent<HTMLAnchorElement>) => {
    // Opening a new tab does not leave the page.
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    event.preventDefault();
    const { hash } = event.currentTarget;
    if (await canLeave()) {
      window.location.hash = hash;
    }
  };

  const handleLogout = async () => {
    if (await canLeave()) {
      onLogout();
    }
  };

  return (
    <nav
      aria-label="Main"
      className="relative flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-[var(--stroke)] bg-white px-6 py-3"
    >
      <a
        href="#/"
        onClick={handleLink}
        className="flex items-center gap-3 font-display text-lg font-semibold text-[var(--navy-dark)]"
      >
        <span className="h-2 w-6 rounded-full bg-[var(--accent-yellow)]" />
        Kanban Studio
      </a>
      <a href="#/" onClick={handleLink} className={linkClass}>
        Boards
      </a>
      {user.isAdmin && (
        <a href="#/users" onClick={handleLink} className={linkClass}>
          Users
        </a>
      )}
      <div className="ml-auto flex items-center gap-4">
        <a
          href="#/account"
          onClick={handleLink}
          className={linkClass}
          aria-label={`Account of ${user.username}`}
        >
          {user.username}
        </a>
        <button
          type="button"
          onClick={handleLogout}
          className={secondaryButtonClass}
        >
          Log out
        </button>
      </div>
    </nav>
  );
};
