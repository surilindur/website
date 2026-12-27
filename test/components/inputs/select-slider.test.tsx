import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

// Mock the Slider so tests can assert its props and trigger value changes
// without driving base-ui slider pointer interactions. The mock renders a
// button that invokes the component's onValueChange handler with a value
// array, mirroring how the real slider emits changes.
let capturedProps: Record<string, unknown> = {};
vi.mock("@/components/ui/slider", () => ({
  Slider: (props: Record<string, unknown>) => {
    capturedProps = props;
    return (
      <div data-testid="slider" id={props.id as string}>
        {/* @ts-expect-error test-only hook not part of JSX types */}
        <button type="button" onClick={() => props.onValueChange([7])}>
          set
        </button>
      </div>
    );
  },
}));

import { SelectSlider } from "@/components/inputs/select-slider";

describe("SelectSlider", () => {
  afterEach(() => cleanup());

  it("renders the label and slider with a value readout matching the step decimals", async () => {
    const screen = await render(
      <SelectSlider
        label="Similarity"
        value={3.5}
        min={0}
        max={1}
        step={0.25}
        disabled={false}
        onChange={() => {}}
      />,
    );

    expect(screen.getByText("Similarity")).toBeTruthy();
    // step 0.25 has 2 decimals, so the readout is "3.50".
    expect(screen.getByText("3.50")).toBeTruthy();

    // The label references the slider root via htmlFor/id.
    const id = screen.container.querySelector("label")!.getAttribute("for")!;
    expect(id).toBeTruthy();
    expect(document.getElementById(id)).toBeTruthy();
  });

  it("passes min, max, step and disabled to the slider and calls onChange on value change", async () => {
    const onChange = vi.fn();
    const screen = await render(
      <SelectSlider
        label="Limit"
        value={5}
        min={1}
        max={10}
        step={1}
        disabled
        onChange={onChange}
      />,
    );

    expect(capturedProps.min).toBe(1);
    expect(capturedProps.max).toBe(10);
    expect(capturedProps.step).toBe(1);
    expect(capturedProps.value).toBe(5);
    expect(capturedProps.disabled).toBe(true);

    // Emit a value change through the mock slider.
    screen.container.querySelector<HTMLButtonElement>("button")!.click();
    await vi.waitFor(() => {
      expect(onChange).toHaveBeenCalled();
      const arg = onChange.mock.calls.at(-1)![0] as unknown;
      // The component forwards the emitted array element (7) to onChange.
      expect(`${Number(arg)}:${arg}`).toBe("7:7");
    });
  });

  it("renders a skeleton when the value is undefined", async () => {
    const screen = await render(
      <SelectSlider
        label="Similarity"
        value={undefined}
        min={0}
        max={1}
        step={0.25}
        disabled={false}
        onChange={() => {}}
      />,
    );

    // The skeleton is hidden from AT while its busy wrapper announces loading.
    expect(screen.container.querySelector('[data-slot="skeleton"]')).toBeTruthy();
    expect(screen.container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.getByText("Similarity")).toBeTruthy();
  });
});
