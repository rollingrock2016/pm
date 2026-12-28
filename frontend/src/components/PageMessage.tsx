import type { ReactNode } from "react";

type PageMessageProps = {
  message: string;
  isError?: boolean;
  children?: ReactNode;
};

export const PageMessage = ({ message, isError, children }: PageMessageProps) => (
  <main className="flex min-h-[80vh] flex-col items-center justify-center gap-4 px-6 text-center text-sm text-[var(--gray-text)]">
    <p role={isError ? "alert" : undefined}>{message}</p>
    {children}
  </main>
);
