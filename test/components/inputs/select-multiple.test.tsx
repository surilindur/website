import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import type React from "react";
import { useState } from "react";
import { SelectMultiple } from "@/components/inputs/select-multiple";

// Render with the real shadcn combobox subcomponents (base-ui) but stub out
// the portal-based popup so tests can inspect and drive the component.
vi.mock("@/components/ui/combobox", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/ui/combobox")>();
  return {
    ...actual,
    ComboboxContent: ({ children }: { children?: React.ReactNode }) => (
      <div data-testid="content">{children}</div>
    ),
  };
});

describe("SelectMultiple", () => {
  const items = { one: "Alpha", two: "Beta", three: "Gamma" } as const;

  afterEach(() => cleanup());

  it("renders the label and a chip for each selected value", async () => {
    const screen = await render(
      <SelectMultiple
        label="Colors"
        value={["one", "three"]}
        items={items}
        disabled={false}
        onChange={() => {}}
      />,
    );

    expect(screen.getByText("Colors")).toBeTruthy();
    const chips = [...screen.container.querySelectorAll('[data-slot="combobox-chip"]')];
    const chipLabels = chips.map((c) => c.textContent?.replace(/[^\w]/g, ""));
    expect(chipLabels).toEqual(["Alpha", "Gamma"]);

    // The icon-only remove buttons carry an accessible label naming the chip.
    const removes = [...screen.container.querySelectorAll('[data-slot="combobox-chip-remove"]')];
    expect(removes.map((r) => r.getAttribute("aria-label"))).toEqual([
      "Remove Alpha",
      "Remove Gamma",
    ]);

    // The label references the combobox via htmlFor/id.
    const id = screen.container.querySelector("label")!.getAttribute("for")!;
    expect(id).toBeTruthy();
    expect(document.getElementById(id)).toBeTruthy();
  });

  it("disables the chips input when disabled", async () => {
    const screen = await render(
      <SelectMultiple label="Colors" value={["two"]} items={items} disabled onChange={() => {}} />,
    );

    const input = screen.container.querySelector<HTMLInputElement>(
      '[data-slot="combobox-chip-input"]',
    )!;
    expect(input.disabled).toBe(true);
  });

  it("calls onChange with the keys of the selected labels and removes chips", async () => {
    const onChange = vi.fn();

    // Controlled wrapper so chip removal updates the rendered selection.
    function Wrapper() {
      const [value, setValue] = useState<(keyof typeof items)[]>(["two", "three"]);
      return (
        <SelectMultiple
          label="Colors"
          value={value}
          items={items}
          disabled={false}
          onChange={(next) => {
            setValue(next);
            onChange(next);
          }}
        />
      );
    }

    const screen = await render(<Wrapper />);

    // Remove the first chip; onChange receives the remaining keys.
    screen.container.querySelector<HTMLElement>('[data-slot="combobox-chip-remove"]')!.click();
    await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith(["three"]));

    // Only one chip remains (Gamma); removing it yields an empty selection.
    screen.container.querySelector<HTMLElement>('[data-slot="combobox-chip-remove"]')!.click();
    await vi.waitFor(() => expect(onChange).toHaveBeenLastCalledWith([]));
  });
});
