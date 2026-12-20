import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

vi.mock("@/components/inputs/template-sources", () => ({
  TemplateSources: () => <button aria-label="Mocked template sources" />,
}));

vi.mock("@idsm-src/template-renderer", () => ({
  TemplateRenderer: class {
    templates = new Map<string, string[]>();
    async loadTemplates(urls: string[]) {
      this.templates.set("loaded", urls);
    }
    async render() {
      return "<span>rendered</span>";
    }
  },
}));

vi.mock("@/components/inputs/input-uri", () => ({
  // Intentionally ignores `disabled` and renders uncontrolled: tests need to
  // supersede in-flight requests by typing a new term while the view would
  // disable the real input.
  InputUri: (props: {
    value: string | undefined;
    onChange: (value: string | undefined) => void;
  }) => (
    <input
      aria-label="Mocked term input"
      defaultValue={props.value}
      onInput={(e) => props.onChange(e.currentTarget.value)}
    />
  ),
}));

vi.mock("@/components/results/result-term", () => ({
  ResultTerm: (props: { term?: { value: string } }) => (
    <span aria-label="Mocked result term">{props.term?.value}</span>
  ),
}));

vi.mock("@/components/results/result-classes", () => ({
  ResultClasses: (props: { endpoint: string; term: string }) => (
    <div aria-label="Mocked result classes">
      {props.endpoint}:{props.term}
    </div>
  ),
}));

vi.mock("@/components/results/result-properties", () => ({
  ResultProperties: (props: {
    page: number;
    pageSize: number;
    properties: unknown[];
    setPage: (n: number) => void;
  }) => (
    <div aria-label="Mocked result properties" data-testid="mocked-result-properties">
      <span data-page={props.page}>{props.properties.length}</span>
      <button onClick={() => props.setPage(props.page + 1)}>Next</button>
    </div>
  ),
}));

interface PendingCall {
  args: unknown[];
  resolve: (value: unknown[]) => void;
  reject: (reason: unknown) => void;
}

// Every mocked collectProperties call stays pending until a test settles it, so
// tests fully control when fetches succeed or fail.
const pendingCalls = vi.hoisted<{ calls: PendingCall[] }>(() => ({ calls: [] }));

vi.mock("@/logic/inspector", () => ({
  collectProperties: vi.fn((endpoint: string, ...rest: unknown[]): Promise<unknown[]> => {
    if (!endpoint) return Promise.resolve([]);
    return new Promise((resolve, reject) => {
      pendingCalls.calls.push({ args: [endpoint, ...rest], resolve, reject });
    });
  }),
}));

import { TermInspector } from "@/views/term-inspector";

describe("TermInspector", () => {
  const defaultProps = {
    endpoints: [{ label: "Ex", value: "https://ex.org/sparql" }],
    templates: [],
    pageSize: 10,
  };

  beforeEach(() => {
    pendingCalls.calls.length = 0;
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => cleanup());

  it("loads properties for the default term and renders results", async () => {
    const screen = await render(
      <MemoryRouter>
        <TermInspector {...defaultProps} />
      </MemoryRouter>,
    );

    await vi.waitFor(() => expect(pendingCalls.calls.length).toBe(1));
    expect(pendingCalls.calls[0]!.args).toEqual([
      "https://ex.org/sparql",
      "http://www.w3.org/2000/01/rdf-schema#Class",
      0,
      10,
      expect.any(AbortSignal),
    ]);

    pendingCalls.calls[0]!.resolve([
      { predicate: { value: "http://example.org/p1" }, object: { value: "o1" } },
      { predicate: { value: "http://example.org/p2" }, object: { value: "o2" } },
    ]);

    await vi.waitFor(() => {
      expect(screen.getByLabelText("Mocked result classes")).toBeTruthy();
      expect(screen.getByTestId("mocked-result-properties")).toBeTruthy();
    });
  });

  it("resets pagination when the term changes", async () => {
    const screen = await render(
      <MemoryRouter>
        <TermInspector {...defaultProps} />
      </MemoryRouter>,
    );

    // Advance to page 1 via the mocked ResultProperties.
    await vi.waitFor(() => expect(pendingCalls.calls.length).toBe(1));
    pendingCalls.calls[0]!.resolve([]);
    await vi.waitFor(() => expect(screen.getByTestId("mocked-result-properties")).toBeTruthy());
    await screen.getByRole("button", { name: "Next" }).click();

    // Settling the page-1 request lets its late then-handler run, which would
    // otherwise re-trigger the effect; the term change below supersedes it.
    pendingCalls.calls[1]!.resolve([]);

    // Change the term through the input: pagination must reset to page 0.
    await screen.getByLabelText("Mocked term input").fill("http://example.org/Other");

    const lastArgs = () => pendingCalls.calls.at(-1)!.args.slice(0, 4);
    await vi.waitFor(() => {
      expect(pendingCalls.calls.length).toBeGreaterThanOrEqual(3);
    });
    // Whichever fetch is the newest, the page argument must have reset to 0.
    await vi.waitFor(() => {
      expect(lastArgs()).toEqual(["https://ex.org/sparql", "http://example.org/Other", 0, 10]);
    });
  });

  it("handles fetch error and recovers after dismissal", async () => {
    const screen = await render(
      <MemoryRouter>
        <TermInspector {...defaultProps} />
      </MemoryRouter>,
    );
    await vi.waitFor(() => expect(pendingCalls.calls.length).toBe(1));
    pendingCalls.calls[0]!.resolve([
      { predicate: { value: "http://example.org/p1" }, object: { value: "o1" } },
    ]);
    await vi.waitFor(() => expect(screen.getByTestId("mocked-result-properties")).toBeTruthy());

    // A subsequent fetch fails: properties must be cleared and the error shown.
    await screen.getByLabelText("Mocked term input").fill("http://example.org/AfterError");
    await vi.waitFor(() => expect(pendingCalls.calls.length).toBe(2));
    pendingCalls.calls[1]!.reject(new Error("fetch failed"));

    await vi.waitFor(() => {
      expect(screen.container.querySelector("[data-testid=mocked-result-properties]")).toBeNull();
      expect(screen.getByText("fetch failed")).toBeTruthy();
    });

    // Errors can be dismissed via the alert's dismiss button.
    const alert = await screen.getByRole("alert");
    await alert.getByRole("button").click();
    expect(screen.container.querySelector("[role=alert]")).toBeNull();
  });

  it("discards results whose response arrives after the request was superseded", async () => {
    const screen = await render(
      <MemoryRouter>
        <TermInspector {...defaultProps} />
      </MemoryRouter>,
    );
    await vi.waitFor(() => expect(pendingCalls.calls.length).toBe(1));

    // Supersede the in-flight request; its signal aborts synchronously.
    await screen.getByLabelText("Mocked term input").fill("http://example.org/Superseded");
    await vi.waitFor(() => expect(pendingCalls.calls.length).toBe(2));
    const supersededSignal = pendingCalls.calls[0]!.args.at(-1) as AbortSignal;

    // Deliver a stale failure only now, after that request was aborted. The
    // view's catch/finally guard on signal.aborted and must ignore it: loading
    // continues for the replacement request instead of showing an AbortError.
    expect(supersededSignal.aborted).toBe(true);
    pendingCalls.calls[0]!.reject(new DOMException("The operation was aborted.", "AbortError"));
    await Promise.resolve(); // flush the stale rejection's guarded handlers

    // The stale rejection must not have ended loading or shown an error: the
    // replacement request is still in flight.
    expect(screen.getByText("Loading properties...")).toBeTruthy();
    expect(screen.container.querySelector("[role=alert]")).toBeNull();

    // The replacement request then settles normally.
    pendingCalls.calls[1]!.resolve([]);
    await vi.waitFor(() => {
      const el = screen.container.querySelector("[data-page]");
      expect(el?.textContent).toBe("0");
    });
  });

  it("does not render properties set by a response arriving after supersede", async () => {
    const screen = await render(
      <MemoryRouter>
        <TermInspector {...defaultProps} />
      </MemoryRouter>,
    );
    await vi.waitFor(() => expect(pendingCalls.calls.length).toBe(1));

    // Supersede the in-flight request, then let it settle with a stale success.
    await screen.getByLabelText("Mocked term input").fill("http://example.org/Superseded");
    await vi.waitFor(() => expect(pendingCalls.calls.length).toBe(2));

    // Deliver the stale result only now, after that request was aborted. The
    // view's then/catch/finally all guard on signal.aborted and must ignore it:
    // loading continues for the replacement request.
    pendingCalls.calls[0]!.resolve([
      { predicate: { value: "http://example.org/stale" }, object: { value: "stale" } },
    ]);
    await Promise.resolve(); // flush the stale success's guarded handlers

    // The stale result must be ignored: loading continues for the replacement.
    expect(screen.getByText("Loading properties...")).toBeTruthy();

    // The replacement request then settles normally.
    pendingCalls.calls[1]!.resolve([
      { predicate: { value: "http://example.org/fresh" }, object: { value: "fresh" } },
    ]);
    await vi.waitFor(() => {
      const el = screen.container.querySelector("[data-page]");
      expect(el?.textContent).toBe("1"); // fresh set rendered; stale one ignored
    });
  });

  it("does not render results when the term is cleared", async () => {
    const screen = await render(
      <MemoryRouter>
        <TermInspector {...defaultProps} />
      </MemoryRouter>,
    );
    await vi.waitFor(() => expect(pendingCalls.calls.length).toBe(1));
    pendingCalls.calls[0]!.resolve([]);
    await vi.waitFor(() => expect(screen.getByTestId("mocked-result-properties")).toBeTruthy());

    // The real InputUri yields undefined for empty or unparsable input.
    await screen.getByLabelText("Mocked term input").fill("");

    expect(pendingCalls.calls.length).toBe(1);
    expect(screen.container.querySelector("[aria-label='Mocked result classes']")).toBeNull();
    expect(screen.container.querySelector("[data-testid=mocked-result-properties]")).toBeNull();
  });

  it("does not fetch when endpoint is missing", async () => {
    const screen = await render(
      <MemoryRouter>
        <TermInspector endpoints={[]} templates={[]} pageSize={10} />
      </MemoryRouter>,
    );

    // The view mounted and settled without any effect triggering a fetch.
    expect(pendingCalls.calls.length).toBe(0);
    expect(screen.container.textContent).not.toContain("Loading properties");
  });
});
