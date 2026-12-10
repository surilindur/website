import { useEffect } from "react";

/**
 * Runs an async effect whenever `deps` change, aborting the previous run via
 * its own `AbortSignal` when a new effect starts or the component unmounts.
 * The signal is aborted synchronously during cleanup, so callbacks should
 * check `signal.aborted` before applying results or reporting errors.
 */
function useAbortableEffect(
  effect: (signal: AbortSignal) => void | Promise<unknown>,
  deps: readonly unknown[],
): void {
  useEffect(() => {
    const controller = new AbortController();
    effect(controller.signal);
    return () => {
      controller.abort();
    };
  }, deps);
}

export { useAbortableEffect };
