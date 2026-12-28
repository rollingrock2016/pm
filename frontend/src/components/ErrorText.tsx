export const ErrorText = ({ message }: { message: string }) =>
  message ? (
    <p role="alert" className="text-sm font-medium text-red-700">
      {message}
    </p>
  ) : null;
