type PageMessageProps = {
  message: string;
  isError?: boolean;
};

export const PageMessage = ({ message, isError }: PageMessageProps) => (
  <main className="flex min-h-screen items-center justify-center text-sm text-[var(--gray-text)]">
    <p role={isError ? "alert" : undefined}>{message}</p>
  </main>
);
