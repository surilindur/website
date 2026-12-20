import { describe, expect, it } from "vitest";
import { renderHook } from "vitest-browser-react";

import { useAbortableAction } from "@/hooks/use-abortable-action";

describe("useAbortableAction", () => {
  it("runs the task with an abort signal and reports its outcome", async () => {
    const hook = await renderHook(() => useAbortableAction());

    let seenSignal: AbortSignal | undefined;
    let done = false;
    await hook.act(async () =>
      hook.result.current.start(async (signal) => {
        seenSignal = signal;
        done = true;
      }),
    );

    expect(seenSignal).toBeInstanceOf(AbortSignal);
    expect(done).toBe(true);
    // Nothing is in flight, so stopping is a no-op.
    expect(hook.result.current.stop()).toBeUndefined();
    await hook.unmount();
  });

  it("aborts the in-flight run when starting a new one", async () => {
    const hook = await renderHook(() => useAbortableAction());

    const signals: AbortSignal[] = [];
    await hook.act(async () =>
      Promise.all([
        hook.result.current.start((signal) => {
          signals.push(signal);
          return new Promise<unknown>(() => {}); // stays in flight
        }),
        hook.result.current.start((signal) => {
          signals.push(signal);
          return new Promise<unknown>(() => {}); // stays in flight
        }),
      ]),
    );

    expect(signals).toHaveLength(2);
    // The first run was superseded and aborted before the second started.
    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(false);
    await hook.unmount();
  });

  it("swallows task failures", async () => {
    const hook = await renderHook(() => useAbortableAction());

    // A rejected task must not surface as an unhandled rejection.
    await expect(
      hook.act(async () => hook.result.current.start(() => Promise.reject(new Error("boom")))),
    ).resolves.not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await hook.unmount();
  });

  it("aborts the in-flight run when stopped directly", async () => {
    const hook = await renderHook(() => useAbortableAction());

    let seenSignal: AbortSignal | undefined;
    await hook.act(() =>
      hook.result.current.start((signal) => {
        seenSignal = signal;
        return new Promise<unknown>(() => {}); // stays in flight
      }),
    );
    expect(seenSignal!.aborted).toBe(false);

    hook.result.current.stop();
    expect(seenSignal!.aborted).toBe(true);
    await hook.unmount();
  });

  it("aborts the in-flight run on unmount", async () => {
    const hook = await renderHook(() => useAbortableAction());

    let seenSignal: AbortSignal | undefined;
    await hook.act(() =>
      hook.result.current.start((signal) => {
        seenSignal = signal;
        return new Promise<unknown>(() => {}); // stays in flight
      }),
    );

    await hook.unmount();
    expect(seenSignal!.aborted).toBe(true);
  });
});
