import { afterEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";

vi.mock("@/components/ui/button", () => ({
  Button: (props: object) => <button {...(props as Record<string, unknown>)} />,
}));

import { SuccessAlert } from "@/components/alerts/success-alert";

describe("SuccessAlert", () => {
  afterEach(() => cleanup());

  it("renders the message and a dismiss button", async () => {
    const onDismiss = vi.fn();
    const { container } = await render(<SuccessAlert message="All good" onDismiss={onDismiss} />);

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("All good");
    container.querySelector("button")!.click();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("renders without a dismiss button when onDismiss is not provided", async () => {
    const { container } = await render(<SuccessAlert message="All good" />);

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("All good");
    expect(container.querySelector("button")).toBeNull();
  });
});
