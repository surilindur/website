import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

// Replace the base-ui Button with a plain button that exposes the variant as a
// data attribute so variant selection can be asserted without class matching.
vi.mock("@/components/ui/button", () => ({
  Button: (props: Record<string, unknown>) => {
    const { variant, _className, ...rest } = props;
    return (
      <button {...(rest as Record<string, never>)} data-variant={String(variant)}>
        {props.children as string}
      </button>
    );
  },
}));

import { SelectToggle } from "@/components/inputs/select-toggle";

describe("SelectToggle", () => {
  const items = { one: "Alpha", two: "Beta", three: "Gamma" };

  afterEach(() => cleanup());

  it("renders a group with an accessible label and a button per item", async () => {
    const screen = await render(
      <SelectToggle
        label="Colors"
        value="two"
        items={items}
        disabled={false}
        onChange={() => {}}
      />,
    );

    const group = screen.container.querySelector('[aria-label="Colors"]')!;
    expect(group).toBeTruthy();

    const buttons = [...group.querySelectorAll("button")];
    expect(buttons.map((b) => b.textContent)).toEqual(["Alpha", "Beta", "Gamma"]);
  });

  it("applies the default variant to the selected item and secondary to the others", async () => {
    const screen = await render(
      <SelectToggle
        label="Colors"
        value="two"
        items={items}
        disabled={false}
        onChange={() => {}}
      />,
    );

    const byVariant = (variant: string) =>
      [...screen.container.querySelectorAll(`button[data-variant="${variant}"]`)].map(
        (b) => b.textContent,
      );

    expect(byVariant("default")).toEqual(["Beta"]);
    expect(byVariant("secondary")).toEqual(["Alpha", "Gamma"]);
  });

  it("renders no selected item when the value is undefined", async () => {
    const screen = await render(
      <SelectToggle
        label="Colors"
        value={undefined}
        items={items}
        disabled={false}
        onChange={() => {}}
      />,
    );

    expect(screen.container.querySelectorAll('button[data-variant="default"]').length).toBe(0);
    expect(screen.container.querySelectorAll('button[data-variant="secondary"]').length).toBe(3);
  });

  it("calls onChange with the item key when a button is clicked", async () => {
    const onChange = vi.fn();
    const screen = await render(
      <SelectToggle
        label="Colors"
        value="one"
        items={items}
        disabled={false}
        onChange={onChange}
      />,
    );

    const gamma = [...screen.container.querySelectorAll("button")].find(
      (b) => b.textContent === "Gamma",
    )!;
    gamma.click();

    expect(onChange).toHaveBeenLastCalledWith("three");
  });

  it("disables every button when disabled", async () => {
    const screen = await render(
      <SelectToggle label="Colors" value="one" items={items} disabled onChange={() => {}} />,
    );

    const buttons = [...screen.container.querySelectorAll("button")];
    expect(buttons.length).toBe(3);
    for (const button of buttons) {
      expect((button as HTMLButtonElement).disabled).toBe(true);
    }
  });
});
