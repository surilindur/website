import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

import { CopyButton } from "@/components/inputs/copy-button";

describe("CopyButton", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("copies the value and shows a temporary confirmation", async () => {
    const writeTextSpy = vi
      .spyOn(globalThis.navigator.clipboard, "writeText")
      .mockImplementation(() => Promise.resolve());
    vi.useFakeTimers();

    const screen = await render(<CopyButton value="hello" />);

    // Before copying, the button offers "Copy to clipboard".
    await screen.getByRole("button", { name: "Copy to clipboard" }).click();
    expect(writeTextSpy).toHaveBeenCalledWith("hello");

    // After the write resolves, the confirmation label appears.
    await vi.waitFor(() => {
      expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
    });

    // The confirmation is temporary and reverts to the idle state.
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.waitFor(() => {
      expect(screen.getByRole("button", { name: "Copy to clipboard" })).toBeTruthy();
    });
  });
});
