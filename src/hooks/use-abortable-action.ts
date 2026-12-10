import { useCallback, useEffect, useRef } from "react";

/**
 * Shared abort scaffolding for imperative actions. `start(task)` creates a run
 * controller, aborts any previous one, and tracks the in-flight task. Starting
 * a new action or unmounting stops the current run. The task receives the run's
 * signal; once aborted, late results should be discarded by the caller.
 */
function useAbortableAction(): {
  start: (task: (signal: AbortSignal) => Promise<unknown>) => void;
  stop: () => void;
} {
  const controller = useRef<AbortController | undefined>(undefined);

  const stop = useCallback((): void => {
    controller.current?.abort();
    controller.current = undefined;
  }, []);

  const start = useCallback(
    (task: (signal: AbortSignal) => Promise<unknown>): void => {
      stop();

      const signalController = new AbortController();
      controller.current = signalController;

      task(signalController.signal).catch(() => undefined);
    },
    [stop],
  );

  useEffect(() => stop, [stop]);

  return { start, stop };
}

export { useAbortableAction };
