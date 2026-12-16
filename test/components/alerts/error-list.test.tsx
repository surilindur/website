import { afterEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";

vi.mock("@/components/ui/button", () => ({
  Button: (props: object) => <button {...(props as Record<string, unknown>)} />,
}));

import { ErrorList } from "@/components/alerts/error-list";

describe("ErrorList", () => {
  afterEach(() => cleanup());

  it("renders one alert per error", async () => {
    const { container } = await render(
      <ErrorList errors={[new Error("one"), new Error("two")]} onDismiss={vi.fn()} />,
    );

    expect(container.querySelectorAll('[role="alert"]')).toHaveLength(2);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("one");
  });

  it("dismisses the clicked error", async () => {
    const first = new Error("first");
    const onDismiss = vi.fn();
    const { container } = await render(<ErrorList errors={[first]} onDismiss={onDismiss} />);

    container.querySelector("button")!.click();
    expect(onDismiss).toHaveBeenCalledWith(first);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
