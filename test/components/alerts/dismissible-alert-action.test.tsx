import { afterEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";

vi.mock("@/components/ui/button", () => ({
  Button: (props: object) => <button {...(props as Record<string, unknown>)} />,
}));

import { DismissibleAlertAction } from "@/components/alerts/dismissible-alert-action";

describe("DismissibleAlertAction", () => {
  afterEach(() => cleanup());

  it("calls onDismiss when the dismiss button is clicked", async () => {
    const onDismiss = vi.fn();
    const { container } = await render(<DismissibleAlertAction onDismiss={onDismiss} />);

    container.querySelector("button")!.click();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("renders nothing when onDismiss is not provided", async () => {
    const { container } = await render(<DismissibleAlertAction />);

    expect(container.querySelector("button")).toBeNull();
  });
});
