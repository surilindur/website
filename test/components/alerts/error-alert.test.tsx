import { afterEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";

vi.mock("@/components/ui/button", () => ({
  Button: (props: object) => <button {...(props as Record<string, unknown>)} />,
}));

import { ErrorAlert } from "@/components/alerts/error-alert";

describe("ErrorAlert", () => {
  afterEach(() => cleanup());

  it("renders the error message and a dismiss button", async () => {
    const onDismiss = vi.fn();
    const { container } = await render(
      <ErrorAlert error={new Error("boom")} onDismiss={onDismiss} />,
    );

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("boom");
    container.querySelector("button")!.click();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("renders without a dismiss button when onDismiss is not provided", async () => {
    const { container } = await render(<ErrorAlert error={new Error("oops")} />);

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("oops");
    expect(container.querySelector("button")).toBeNull();
  });

  it("renders the error stack when present", async () => {
    const error = new Error("kaboom");
    const { container } = await render(<ErrorAlert error={error} />);

    expect(container.querySelector("pre")?.textContent).toBe(error.stack);
  });

  it("omits the stack section when the error has no stack", async () => {
    const error = { message: "no stack" } as Error;
    const { container } = await render(<ErrorAlert error={error} />);

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("no stack");
    expect(container.querySelector("pre")).toBeNull();
  });
});
