import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import type React from "react";

// Use the real base-ui select subcomponents but capture the root's props so the
// onValueChange handler can be invoked directly (the nullish branch is not
// reachable through the UI, since base-ui never emits a null item value here).
let capturedProps: { onValueChange?: ((v: string | null) => void) & Function } = {};
vi.mock("@/components/ui/select", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/ui/select")>();
  return {
    ...actual,
    Select: (props: Record<string, unknown>) => {
      capturedProps = props as typeof capturedProps;
      const Root = actual.Select as React.ComponentType<Record<string, unknown>>;
      return <Root {...props} />;
    },
  };
});

import { SelectOne } from "@/components/inputs/select-one";

describe("SelectOne", () => {
  const items = { one: "Alpha", two: "Beta", three: "Gamma" } as const;

  afterEach(() => cleanup());

  it("renders the label and trigger with the selected option's label", async () => {
    const screen = await render(
      <SelectOne label="Colors" value="two" items={items} disabled={false} onChange={() => {}} />,
    );

    expect(screen.getByText("Colors")).toBeTruthy();

    // The label references the select root via htmlFor/id.
    const id = screen.container.querySelector("label")!.getAttribute("for")!;
    expect(id).toBeTruthy();
    expect(document.getElementById(id)).toBeTruthy();

    const trigger = screen.container.querySelector('[data-slot="select-trigger"]')!;
    expect(trigger.textContent).toContain("Beta");
  });

  it("renders a disabled trigger when disabled", async () => {
    const screen = await render(
      <SelectOne label="Colors" value="one" items={items} disabled onChange={() => {}} />,
    );

    const trigger = screen.container.querySelector('[data-slot="select-trigger"]')!;
    expect(trigger.hasAttribute("data-disabled")).toBe(true);
  });

  it("renders a skeleton when the value is undefined", async () => {
    const screen = await render(
      <SelectOne
        label="Colors"
        value={undefined}
        items={items}
        disabled={false}
        onChange={() => {}}
      />,
    );

    // The skeleton is hidden from AT while its busy wrapper announces loading.
    expect(screen.container.querySelector('[data-slot="skeleton"]')).toBeTruthy();
    expect(screen.container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.getByText("Colors")).toBeTruthy();
  });

  it("renders an item per entry and calls onChange with the key when selected", async () => {
    const onChange = vi.fn();
    const screen = await render(
      <SelectOne label="Colors" value="one" items={items} disabled={false} onChange={onChange} />,
    );

    // Open the popup rendered in a portal.
    screen.container.querySelector<HTMLElement>('[data-slot="select-trigger"]')!.click();

    await vi.waitFor(() => {
      const options = [...document.querySelectorAll('[role="option"]')];
      expect(options.map((o) => o.textContent?.replace(/[^\w]/g, ""))).toContain("Alpha");
      expect(document.querySelectorAll('[role="option"]').length).toBe(3);
    });

    const gamma = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
      o.textContent?.includes("Gamma"),
    )!;
    gamma.click();

    await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith("three"));
  });

  it("calls onChange with undefined when the select emits a nullish value", async () => {
    const onChange = vi.fn();
    await render(
      <SelectOne label="Colors" value="one" items={items} disabled={false} onChange={onChange} />,
    );

    // Invoke the captured handler to exercise the `?? undefined` fallback.
    (capturedProps.onValueChange as (v: null) => void)(null);
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });
});
