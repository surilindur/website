import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import * as React from "react";
import { TemplateSources as Templates } from "@/components/inputs/template-sources";

// Stateful dialog mock: Dialog owns the open state and re-renders when the trigger clicks.
vi.mock("@/components/ui/dialog", () => {
  const setterHolder: { setOpen?: (open: boolean) => void } = {};

  return {
    Dialog: ({ children }: { children?: React.JSX.Element[] }) => {
      const [open, setOpen] = React.useState(false);
      setterHolder.setOpen = setOpen;
      return (
        <div>
          {!open && <div data-testid="dialog-closed" />}
          {children}
          {open && <div data-testid="dialog-open" />}
        </div>
      );
    },
    DialogTrigger: ({ render }: { render?: React.JSX.Element }) =>
      // Clone rather than wrap so props land on the Button mock's <button>.
      React.cloneElement(render as React.ReactElement<Record<string, any>>, {
        "data-testid": "dialog-trigger",
        onClick: () => setterHolder.setOpen?.(true),
      }),
    DialogContent: ({
      children,
      className: _c,
    }: {
      children?: React.JSX.Element[];
      className?: string;
    }) => <div data-testid="dialog-content">{children}</div>,
  };
});

vi.mock("@/components/ui/input", () => ({
  Input: (props: React.ComponentProps<"input">) => <input {...props} />,
}));

// Keep cva variant branches in ui/button.tsx out of this test's per-file coverage.
vi.mock("@/components/ui/button", () => ({
  Button: (props: React.ComponentProps<"button"> & { variant?: string; size?: string }) => {
    const { variant: _variant, size: _size, ...rest } = props;
    return <button {...rest} />;
  },
}));

vi.mock("@/components/ui/spinner", () => ({
  Spinner: () => <span data-testid="spinner" />,
}));

const loadTemplatesSpy = vi.hoisted(() => vi.fn());
vi.mock("@idsm-src/template-renderer", () => ({
  TemplateRenderer: class {
    templates = new Map();
    loadTemplates = loadTemplatesSpy;
  },
}));

describe("TemplateSources", () => {
  function buttons(container: HTMLElement): HTMLButtonElement[] {
    return [...container.querySelectorAll("button")];
  }

  beforeEach(() => {
    // Pending default so the load effect never rejects before a test arms its mock.
    loadTemplatesSpy.mockReturnValue(new Promise<void>(() => {}));
  });

  afterEach(() => cleanup());

  async function openDialog(container: HTMLElement) {
    container.querySelector<HTMLButtonElement>("[data-testid='dialog-trigger']")!.click();
    return vi.waitFor(() => {
      const el = container.querySelector("[data-testid='dialog-content']");
      if (!el) throw new Error("dialog not open");
      return el as HTMLElement;
    });
  }

  it("disables the trigger while templates are loading and renders sources with remove buttons", async () => {
    let resolveLoading!: () => void;
    loadTemplatesSpy.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveLoading = resolve;
      }),
    );

    const onChange = vi.fn();
    const { container } = await render(
      <Templates
        disabled={false}
        value={["https://a.example/t.nt", "https://b.example/t.nt"]}
        renderer={
          {
            // ITemplateRenderer.templates is a Map<termType, ITemplate[]>.
            templates: new Map([
              [
                "NamedNode",
                [{ etaName: "t1", valuePattern: /x/, sparqlEndpoint: "", termType: "NamedNode" }],
              ],
              // The caption sums .length over the map's values (arrays of templates).
              ["Literal", [{ etaName: "t2" }]],
            ]),
            loadTemplates: loadTemplatesSpy,
          } as never
        }
        onError={() => {}}
        onChange={onChange}
      />,
    );

    expect(loadTemplatesSpy).toHaveBeenCalledWith(
      ["https://a.example/t.nt", "https://b.example/t.nt"],
      expect.any(AbortSignal),
    );

    const trigger = container.querySelector("[data-testid='dialog-trigger']")!;
    expect((trigger as HTMLElement & { disabled: boolean }).disabled).toBe(true);

    resolveLoading();
    await vi.waitFor(() =>
      expect((trigger as HTMLElement & { disabled: boolean }).disabled).toBe(false),
    );

    const content = await openDialog(container);
    expect(content.textContent).toContain("There are currently 2 templates loaded.");
    expect(content.textContent).toContain("https://a.example/t.nt");
    expect(content.textContent).toContain("https://b.example/t.nt");

    const removeButtons = buttons(content).filter((b) => b.textContent === "Remove");
    expect(removeButtons.length).toBe(2);
    removeButtons[0].click();
    expect(onChange).toHaveBeenCalledWith(["https://b.example/t.nt"]);
  });

  it("disables the trigger while templates are being reloaded for a new source", async () => {
    const resolvers: Array<() => void> = [];
    loadTemplatesSpy.mockImplementation(
      () => new Promise<void>((resolve) => resolvers.push(resolve)),
    );

    // Stateful wrapper so value changes actually re-render TemplateSources.
    let setValue: ((value: string[]) => void) | undefined;
    function Wrapper({ onChange }: { onChange: (value: string[]) => void }) {
      const [value, setter] = React.useState(["https://a.example"]);
      setValue = setter;
      return (
        <Templates
          disabled={false}
          value={value}
          renderer={{ templates: new Map(), loadTemplates: loadTemplatesSpy } as never}
          onError={() => {}}
          onChange={(next) => {
            onChange(next);
            setValue!(next);
          }}
        />
      );
    }

    const onChange = vi.fn();
    const { container } = await render(<Wrapper onChange={onChange} />);

    const trigger = container.querySelector("[data-testid='dialog-trigger']")!;
    expect((trigger as HTMLElement & { disabled: boolean }).disabled).toBe(true);
    resolvers[0]();
    await vi.waitFor(() =>
      expect((trigger as HTMLElement & { disabled: boolean }).disabled).toBe(false),
    );

    // Changing value re-runs the load effect and disables the trigger again.
    setValue!(["https://a.example", "https://b.example"]);
    const trigger2 = container.querySelector("[data-testid='dialog-trigger']")!;
    await vi.waitFor(() =>
      expect((trigger2 as HTMLElement & { disabled: boolean }).disabled).toBe(true),
    );
    resolvers[1]();
    await vi.waitFor(() =>
      expect((trigger2 as HTMLElement & { disabled: boolean }).disabled).toBe(false),
    );
  });

  it("adds a parsable source and deduplicates repeated adds", async () => {
    loadTemplatesSpy.mockResolvedValue(undefined);
    const onChange = vi.fn();
    const { container } = await render(
      <Templates
        disabled={false}
        value={["https://a.example"]}
        renderer={{ templates: new Map(), loadTemplates: loadTemplatesSpy } as never}
        onError={() => {}}
        onChange={onChange}
      />,
    );

    await vi.waitFor(() =>
      expect(
        (
          container.querySelector("[data-testid='dialog-trigger']") as HTMLElement & {
            disabled: boolean;
          }
        ).disabled,
      ).toBe(false),
    );
    const content = await openDialog(container);
    const input = content.querySelector("input")!;
    const set = (value: string) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };

    const addButton = buttons(content).find((b) => b.textContent === "Add")!;
    expect(addButton.disabled).toBe(true);

    set("not a url");
    expect(addButton.disabled).toBe(true);

    set("https://new.example/t.nt");
    expect(addButton.disabled).toBe(false);
    addButton.click();
    expect(onChange).toHaveBeenCalledWith(["https://a.example", "https://new.example/t.nt"]);

    // handleAdd spreads the original `value` prop, which this test never updates on re-render.
    onChange.mockClear();
    set("https://a.example");
    addButton.click();
    expect(onChange).toHaveBeenCalledWith(["https://a.example"]);
  });

  it("reports a load failure without touching the sources", async () => {
    const onError = vi.fn();
    await render(
      <Templates
        disabled={false}
        value={["https://a.example"]}
        renderer={
          { templates: new Map(), loadTemplates: () => Promise.reject(new Error("boom")) } as never
        }
        onError={onError}
        onChange={() => {}}
      />,
    );

    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(expect.any(Error)));
  });

  it("ignores a load rejection whose effect was aborted mid-flight", async () => {
    // Control each run's settle timing so the first run can be rejected after its abort.
    const resolvers: Array<(ok: boolean) => void> = [];
    loadTemplatesSpy.mockImplementation(
      () =>
        new Promise<void>((resolve, reject) =>
          resolvers.push((ok) => (ok ? resolve() : reject(new Error("boom")))),
        ),
    );

    const onError = vi.fn();
    let setValue: ((value: string[]) => void) | undefined;

    function Wrapper() {
      const [value, setter] = React.useState(["https://a.example"]);
      setValue = setter;
      return (
        <Templates
          disabled={false}
          value={value}
          renderer={{ templates: new Map(), loadTemplates: loadTemplatesSpy } as never}
          onError={onError}
          onChange={() => {}}
        />
      );
    }

    await render(<Wrapper />);
    // Changing value re-runs the effect, aborting the first run's signal synchronously.
    setValue!(["https://a.example", "https://b.example"]);
    await vi.waitFor(() => expect(loadTemplatesSpy).toHaveBeenCalledTimes(2));

    // Reject the abandoned run; its catch/finally see `signal.aborted` and stay silent.
    resolvers[0](false);
    await Promise.resolve();
    expect(onError).not.toHaveBeenCalled();

    // The current run is untouched by the stale rejection.
    resolvers[1](true);
    const trigger = document.querySelector("[data-testid='dialog-trigger']") as HTMLElement & {
      disabled: boolean;
    };
    await vi.waitFor(() => expect(trigger.disabled).toBe(false));
  });
});
