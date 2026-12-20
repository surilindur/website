import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import type React from "react";
import type { ValueWithLabel } from "@/logic/types";
import { QueryExamples as Examples } from "@/components/inputs/query-examples";

vi.mock("@/components/ui/button", () => ({
  Button: (props: React.ComponentProps<"button"> & { variant?: string; size?: string }) => {
    const { variant: _variant, size: _size, ...rest } = props;
    return <button {...rest} />;
  },
}));

vi.mock("@/components/ui/command", () => ({
  CommandDialog: (props: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children?: React.ReactNode;
  }) => (props.open ? <div data-testid="command-dialog">{props.children}</div> : null),
  Command: (props: { children?: React.ReactNode }) => <div>{props.children}</div>,
  CommandInput: (props: React.ComponentProps<"input">) => <input {...props} />,
  CommandList: (props: { children?: React.ReactNode }) => <div>{props.children}</div>,
  CommandEmpty: (props: { children?: React.ReactNode }) => (
    <div data-testid="command-empty">{props.children}</div>
  ),
  // cmdk's real CommandItem fires onSelect when an item is picked; the mock wires that to a click.
  CommandItem: (props: { onSelect: () => void; children?: React.ReactNode }) => (
    <button onClick={props.onSelect}>{props.children}</button>
  ),
}));

vi.mock("@/components/ui/spinner", () => ({
  Spinner: () => <span data-testid="spinner" />,
}));

const collectQueryExamplesSpy = vi.hoisted(() => vi.fn());
vi.mock("@/logic/examples", () => ({
  collectQueryExamples: (endpoint: string, signal: AbortSignal) =>
    collectQueryExamplesSpy(endpoint, signal),
}));

describe("QueryExamples", () => {
  const examples: ValueWithLabel[] = [
    { label: "Triple count", value: "SELECT COUNT(?s) WHERE {?s ?p ?o}" },
    { label: "Named nodes", value: "SELECT DISTINCT ?s WHERE {?s ?p ?o LIMIT 10}" },
  ];

  function pendingExamples() {
    // Optional params keep the initial placeholders compatible with the later reassignments.
    const state = {
      resolve: (_result?: unknown) => {},
      reject: (_reason?: unknown) => {},
    };
    collectQueryExamplesSpy.mockReturnValueOnce(
      new Promise<ValueWithLabel[]>((resolve, reject) => {
        state.resolve = () => resolve(examples);
        state.reject = (ex?: unknown) => reject(ex ?? new Error("fetch failed"));
      }),
    );
    return state;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    // Pending default so an effect that runs before a mock is armed never rejects.
    collectQueryExamplesSpy.mockReturnValue(new Promise<ValueWithLabel[]>(() => {}));
  });

  afterEach(() => cleanup());

  it("does not fetch and disables the button when there is no endpoint", async () => {
    await render(
      <Examples disabled={false} endpoint={undefined} onSelect={() => {}} onError={() => {}} />,
    );
    expect(collectQueryExamplesSpy).not.toHaveBeenCalled();
    expect(
      document.querySelector<HTMLButtonElement>('button[aria-label="Query examples"]')!.disabled,
    ).toBe(true);
  });

  it("disables the button when disabled", async () => {
    await render(<Examples disabled endpoint={undefined} onSelect={() => {}} onError={() => {}} />);
    expect(
      document.querySelector<HTMLButtonElement>('button[aria-label="Query examples"]')!.disabled,
    ).toBe(true);
  });

  it("shows a spinner while loading and disables the button", async () => {
    await render(
      <Examples
        disabled={false}
        endpoint="https://example.org/sparql"
        onSelect={() => {}}
        onError={() => {}}
      />,
    );

    // The effect runs before the test body, so arm the pending mock afterwards.
    expect(collectQueryExamplesSpy).toHaveBeenCalledWith(
      "https://example.org/sparql",
      expect.any(AbortSignal),
    );
    const button = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Query examples"]',
    )!;
    expect(button.disabled).toBe(true);
    expect(button.querySelector("[data-testid='spinner']")).not.toBeNull();
  });

  it("opens the dialog with the loaded examples and selects one", async () => {
    const state = pendingExamples();
    const onSelect = vi.fn();

    await render(
      <Examples
        disabled={false}
        endpoint="https://example.org/sparql"
        onSelect={onSelect}
        onError={() => {}}
      />,
    );

    state.resolve();
    const button = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Query examples"]',
    )!;
    await vi.waitFor(() => expect(button.disabled).toBe(false));

    button.click();
    const dialog = await vi.waitFor(() => {
      const el = document.querySelector("[data-testid='command-dialog']");
      if (!el) throw new Error("dialog not open");
      return el;
    });

    // The search input inside the dialog carries its own label for screen readers.
    expect(dialog.querySelector('input[aria-label="Search query examples"]')).not.toBeNull();

    const itemButtons = [...dialog.querySelectorAll("button")];
    expect(itemButtons.length).toBe(2);

    itemButtons[0].click();
    await vi.waitFor(() => expect(onSelect).toHaveBeenCalledWith(examples[0].value));
    await vi.waitFor(() =>
      expect(document.querySelector("[data-testid='command-dialog']")).toBe(null),
    );
  });

  it("reports the fetch error", async () => {
    const state = pendingExamples();
    const onError = vi.fn();

    await render(
      <Examples
        disabled={false}
        endpoint="https://example.org/sparql"
        onSelect={() => {}}
        onError={onError}
      />,
    );

    state.reject("boom");
    await vi.waitFor(() =>
      expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "boom" })),
    );
  });

  it("ignores a resolution that arrives after unmount", async () => {
    const state = pendingExamples();
    const { unmount } = await render(
      <Examples
        disabled={false}
        endpoint="https://example.org/sparql"
        onSelect={() => {}}
        onError={() => {}}
      />,
    );

    unmount();
    // The unmount cleanup must have aborted the in-flight fetch.
    await vi.waitFor(() =>
      expect((collectQueryExamplesSpy.mock.calls.at(-1)![1] as AbortSignal).aborted).toBe(true),
    );

    state.resolve();
    await Promise.resolve(); // let the guarded resolution settle without error
  });

  it("ignores a rejection that arrives after unmount", async () => {
    const state = pendingExamples();
    const onError = vi.fn();
    const { unmount } = await render(
      <Examples
        disabled={false}
        endpoint="https://example.org/sparql"
        onSelect={() => {}}
        onError={() => {}}
      />,
    );

    unmount();
    state.reject("boom");
    await Promise.resolve();
    expect(onError).not.toHaveBeenCalled();
  });

  it("aborts the pending fetch when the endpoint changes", async () => {
    const state = pendingExamples();
    const { rerender } = await render(
      <Examples
        disabled={false}
        endpoint="https://example.org/sparql"
        onSelect={() => {}}
        onError={() => {}}
      />,
    );
    const signal = collectQueryExamplesSpy.mock.calls[0][1] as AbortSignal;

    state.resolve();
    rerender(
      <Examples
        disabled={false}
        endpoint="https://other.org/sparql"
        onSelect={() => {}}
        onError={() => {}}
      />,
    );
    await vi.waitFor(() => expect(signal.aborted).toBe(true));
  });
});
