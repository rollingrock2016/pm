import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "@/lib/api";

// Loads something when the component appears, and again on reload. The function
// given must stay the same between renders.
export const useLoad = <T,>(fetchData: () => Promise<T>) => {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(
    () =>
      fetchData().then(
        (result) => {
          setData(result);
          setError("");
        },
        (failure) => setError(errorMessage(failure))
      ),
    [fetchData]
  );

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, error, reload };
};
