import { afterEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import type React from "react";
import { QueryEndpoint as Endpoint } from "@/components/inputs/query-endpoint";

vi.mock("@/components/ui/input", () => ({
  Input: (props: React.ComponentProps<"input">) => <input {...props} />,
}));

describe("QueryEndpoint", () => {
  afterEach(() => cleanup());

  it("renders a datalist with completions and a disabled input", async () => {
    const { container } = await render(
      <Endpoint
        disabled
        value="https://example.org/sparql"
        items={[
          { label: "A", value: "https://a.example" },
          { label: "B", value: "https://b.example" },
        ]}
        onChange={() => {}}
      />,
    );

    const input = container.querySelector<HTMLInputElement>('input[aria-label="Query source"]')!;
    expect(input.disabled).toBe(true);
    expect(input.defaultValue).toBe("https://example.org/sparql");
    const options = [...container.querySelectorAll("option")];
    expect(options.length).toBe(2);
    expect(options.map((o) => o.textContent)).toEqual(["A", "B"]);
  });

  it("calls onChange with the value on blur and undefined when empty", async () => {
    const onChange = vi.fn();
    const { container } = await render(
      <Endpoint disabled={false} value="old" items={[]} onChange={onChange} />,
    );

    const input = container.querySelector<HTMLInputElement>('input[aria-label="Query source"]')!;

    const set = (value: string) => {
      input.value = value;
    };

    // base-ui fires onBlur on focusout; React attaches listeners at the root.
    set("https://new.example");
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith("https://new.example"));

    set("");
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });
});
