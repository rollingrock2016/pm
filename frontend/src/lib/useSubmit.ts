import { useState } from "react";
import { errorMessage } from "@/lib/api";

// Runs a request, keeping track of whether it is under way, and why it failed.
export const useSubmit = () => {
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const submit = async (action: () => Promise<unknown>) => {
    setError("");
    setIsBusy(true);
    try {
      await action();
    } catch (failure) {
      setError(errorMessage(failure));
    }
    setIsBusy(false);
  };

  return { error, isBusy, submit };
};
