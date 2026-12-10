import { afterEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import type React from "react";
import { InputUri } from "@/components/inputs/input-uri";

vi.mock("@/components/ui/input", () => ({
  Input: (props: React.ComponentProps<"input">) => <input {...props} />,
}));

describe("InputUri", () => {
  afterEach(() => cleanup());

  const setValue = (input: HTMLInputElement, value: string) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };

  it("renders an input reflecting value and disabled", async () => {
    const { container } = await render(
      <InputUri disabled value="https://example.org/sparql" onChange={() => {}} />,
    );

    const input = container.querySelector("input")!;
    expect(input.disabled).toBe(true);
    expect(input.value).toBe("https://example.org/sparql");
  });

  it("calls onChange with the value when a valid URL is entered", async () => {
    const onChange = vi.fn();
    const { container } = await render(<InputUri disabled={false} value="" onChange={onChange} />);

    const input = container.querySelector("input")!;
    setValue(input, "https://new.example/sparql");

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith("https://new.example/sparql"));
  });

  it("calls onChange with undefined when the value is empty", async () => {
    const onChange = vi.fn();
    const { container } = await render(
      <InputUri disabled={false} value="https://example.org" onChange={onChange} />,
    );

    const input = container.querySelector("input")!;
    setValue(input, "");

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(undefined));
  });

  it("calls onChange with undefined when the value is not a parseable URL", async () => {
    const onChange = vi.fn();
    const { container } = await render(
      <InputUri disabled={false} value="https://example.org" onChange={onChange} />,
    );

    const input = container.querySelector("input")!;
    setValue(input, "not a url");

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(undefined));
  });
});
