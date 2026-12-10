import { describe, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";

import { useAbortableEffect } from "@/hooks/use-abortable-effect";

describe("useAbortableEffect", () => {
  it("runs the effect with an abort signal and aborts on unmount", async () => {
    const signals: AbortSignal[] = [];
    const effect = vi.fn((signal: AbortSignal): void => {
      signals.push(signal);
    });

    const hook = await renderHook(() => useAbortableEffect(effect, []));

    expect(effect).toHaveBeenCalledTimes(1);
    expect(signals[0]!.aborted).toBe(false);

    await hook.unmount();

    expect(signals[0]!.aborted).toBe(true);
  });

  it("reruns the effect and aborts the previous signal when deps change", async () => {
    const signals: AbortSignal[] = [];
    const effect = vi.fn((signal: AbortSignal): void => {
      signals.push(signal);
    });

    const hook = await renderHook(
      (props?: { dep: number }) => useAbortableEffect(effect, [props!.dep]),
      { initialProps: { dep: 1 } },
    );
    await hook.rerender({ dep: 2 });
    await hook.unmount();

    expect(effect).toHaveBeenCalledTimes(2);
    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(true);
  });
});
