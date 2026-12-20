import { describe, expect, it } from "vitest";
import { renderHook } from "vitest-browser-react";

import { useErrors } from "@/hooks/use-errors";

describe("useErrors", () => {
  it("starts with no errors and accumulates added errors", async () => {
    const hook = await renderHook(() => useErrors());

    expect(hook.result.current.errors).toEqual([]);

    const first = new Error("first");
    const second = new Error("second");
    await hook.act(() => hook.result.current.addError(first));
    await hook.act(() => hook.result.current.addError(second));

    expect(hook.result.current.errors).toEqual([first, second]);
  });

  it("removes a dismissed error while keeping the others", async () => {
    const first = new Error("first");
    const second = new Error("second");
    const hook = await renderHook(() => useErrors());

    await hook.act(() => hook.result.current.addError(first));
    await hook.act(() => hook.result.current.addError(second));

    await hook.act(() => hook.result.current.dismissError(first));

    expect(hook.result.current.errors).toEqual([second]);
  });
});
