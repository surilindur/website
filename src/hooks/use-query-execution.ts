import { useCallback, useState } from "react";
import { reportAbortableError } from "@/logic/helpers";
import { executeQueryWithWorker } from "@/logic/queries";
import type { QueryResult } from "@/logic/types";
import { useAbortableAction } from "@/hooks/use-abortable-action";

/** Runs a SPARQL query, owning the busy and result state it reports. */
function useQueryExecution(onError: (error: Error) => void): {
  startQueryExecution: (endpoint: string, query: string) => void;
  stopQueryExecution: () => void;
  resetResult: () => void;
  busy: boolean;
  result: QueryResult | undefined;
} {
  const run = useAbortableAction();
  const [busy, setBusy] = useState<boolean>(false);
  const [result, setResult] = useState<QueryResult | undefined>(undefined);

  const startQueryExecution = useCallback(
    (endpoint: string, query: string): void => {
      setBusy(true);
      setResult(undefined);

      run.start(async (signal) => {
        try {
          const result = await executeQueryWithWorker(endpoint, query, signal);
          // A superseded or stopped run's outcome is discarded.
          if (!signal.aborted) {
            setResult(result);
          }
        } catch (ex: unknown) {
          reportAbortableError(ex, signal, onError);
        } finally {
          // Each run releases the busy flag only when its own promise settles.
          setBusy(false);
        }
      });
    },
    [onError, run],
  );

  // Clearing the result lets a sibling action hide this hook's outcome.
  const resetResult = useCallback((): void => setResult(undefined), []);

  return { startQueryExecution, stopQueryExecution: run.stop, resetResult, busy, result };
}

export { useQueryExecution };
