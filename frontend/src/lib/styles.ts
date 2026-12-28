// Tailwind classes shared by several components.

export const labelClass =
  "block text-xs font-semibold uppercase tracking-[0.15em] text-[var(--gray-text)]";

export const inputClass =
  "rounded-xl border border-[var(--stroke)] bg-white px-3 py-2 text-sm font-medium normal-case tracking-normal text-[var(--navy-dark)] outline-none transition focus:border-[var(--primary-blue)] disabled:bg-[var(--surface)]";

export const primaryButtonClass =
  "rounded-full bg-[var(--secondary-purple)] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:brightness-110 disabled:opacity-50";

export const secondaryButtonClass =
  "rounded-full border border-[var(--stroke)] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-[var(--primary-blue)] transition hover:border-[var(--primary-blue)] disabled:opacity-50";

export const quietButtonClass =
  "rounded-full border border-transparent px-2 py-1 text-xs font-semibold text-[var(--gray-text)] transition hover:border-[var(--stroke)] hover:text-[var(--navy-dark)]";

export const panelClass =
  "rounded-3xl border border-[var(--stroke)] bg-white p-6 shadow-[var(--shadow)]";
