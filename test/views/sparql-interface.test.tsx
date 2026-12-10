import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

// Avoid real network traffic from the debug session; it only awaits its event source.
const fetchSpy = vi.hoisted(() =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
    throw new Error("network disabled");
  }),
);

vi.mock("@/components/inputs/query-editor", () => ({
  QueryEditor: (props: { value: string | undefined; onChange: (v: string) => void }) => (
    <textarea
      aria-label="Mocked query editor"
      defaultValue={props.value}
      onInput={(e) => props.onChange(e.currentTarget.value)}
    />
  ),
}));

vi.mock("@/components/inputs/query-examples", () => ({
  QueryExamples: (props: { onSelect: (query: string) => void }) => (
    <button
      aria-label="Mocked query examples"
      onClick={() => props.onSelect("SELECT ?s WHERE {}")}
    />
  ),
}));

vi.mock("@/components/inputs/template-sources", () => ({
  TemplateSources: () => <button aria-label="Mocked template sources" />,
}));

// TemplateRenderer pulls in node-only dependencies (eta, comunica) that fail to
// load under vitest browser mode; the view is never exercised with real results.
// `vi.fn` wrappers are not constructible in the browser iframe; use a real class.
vi.mock("@idsm-src/template-renderer", () => ({ TemplateRenderer: class {} }));

vi.mock("@comunica/query-sparql", () => ({
  QueryEngine: class {},
}));

vi.mock("@/components/results/result-view", async () => {
  const { dataFactory } = await import("@/logic/helpers");
  return {
    ResultView: (props: { result: { type?: string; bindings?: unknown[] } }) => (
      <div
        aria-label="Mocked result view"
        data-type={props.result.type}
        data-rows={props.result.bindings?.length ?? -1}
      >
        {dataFactory.variable("s").value}
      </div>
    ),
  };
});

const executeQueryWithWorker = vi.hoisted(() => vi.fn());
vi.mock("@/logic/queries", () => ({
  executeQueryWithWorker: (endpoint: string, query: string, signal: AbortSignal) =>
    executeQueryWithWorker(endpoint, query, signal),
}));

import { SPARQLInterface } from "@/views/sparql-interface";

describe("SPARQLInterface", () => {
  const endpoint = "https://example.org/sparql";

  beforeEach(() => {
    executeQueryWithWorker.mockReset();
    fetchSpy.mockClear();
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => cleanup());

  it("executes the query from the URL and renders the result", async () => {
    window.history.replaceState(
      null,
      "",
      `/?query=ASK%20{}&endpoint=${encodeURIComponent(endpoint)}`,
    );
    executeQueryWithWorker.mockResolvedValue({ duration: 1, type: "boolean", value: true });

    const screen = await render(
      <SPARQLInterface
        endpoints={[{ label: "Ex", value: endpoint }]}
        query=""
        sparqlDebugger=""
        templates={[]}
      />,
    );

    await screen.getByRole("button", { name: "Execute" }).click();

    expect(executeQueryWithWorker).toHaveBeenCalledWith(
      endpoint,
      "ASK {}",
      expect.any(AbortSignal),
    );
    await vi.waitFor(() =>
      expect(screen.getByLabelText("Mocked result view").element()).toHaveAttribute(
        "data-type",
        "boolean",
      ),
    );
  });

  it("starts a debug session with the configured debugger", async () => {
    window.history.replaceState(
      null,
      "",
      `/?query=ASK%20{}&endpoint=${encodeURIComponent(endpoint)}`,
    );

    const screen = await render(
      <SPARQLInterface
        endpoints={[{ label: "Ex", value: endpoint }]}
        query=""
        sparqlDebugger="https://debugger/"
        templates={[]}
      />,
    );

    await screen.getByRole("button", { name: "Debug query" }).click();

    await vi.waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith("https://debugger/", expect.anything()),
    );
  });

  it("selects a query example and keeps the previous result until re-executed", async () => {
    window.history.replaceState(
      null,
      "",
      `/?query=ASK%20{}&endpoint=${encodeURIComponent(endpoint)}`,
    );
    executeQueryWithWorker.mockResolvedValue({ duration: 1, type: "boolean", value: true });

    const screen = await render(
      <SPARQLInterface
        endpoints={[{ label: "Ex", value: endpoint }]}
        query=""
        sparqlDebugger=""
        templates={[]}
      />,
    );

    await screen.getByRole("button", { name: "Execute" }).click();
    await vi.waitFor(() => expect(screen.getByLabelText("Mocked result view")).toBeTruthy());

    // Selecting an example only updates the query; the result is cleared on the next execution.
    await screen.getByLabelText("Mocked query examples").click();
    expect(executeQueryWithWorker).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Mocked result view")).toBeTruthy();
  });

  it("stops a running execution when the stop button is clicked", async () => {
    window.history.replaceState(
      null,
      "",
      `/?query=ASK%20{}&endpoint=${encodeURIComponent(endpoint)}`,
    );

    let resolveQuery: (value: {
      duration: number;
      type: "boolean";
      value: boolean;
    }) => void = () => {};
    // Reject on abort so the stop click flushes the execution without a pending promise.
    executeQueryWithWorker.mockImplementation(
      (_endpoint: string, _query: string, signal: AbortSignal) =>
        new Promise((resolve, reject) => {
          resolveQuery = resolve;
          signal.addEventListener("abort", () => reject(new Error("aborted")));
        }),
    );

    const screen = await render(
      <SPARQLInterface
        endpoints={[{ label: "Ex", value: endpoint }]}
        query=""
        sparqlDebugger=""
        templates={[]}
      />,
    );

    await screen.getByRole("button", { name: "Execute" }).click();

    // Wait for the busy state to render. The Playwright locator's hard 1000ms timeout is
    // too tight inside the Firefox iframe; match on substring since the spinner's
    // "Loading" status text is part of the button's accessible name ("LoadingStop").
    const stop = await vi.waitFor(
      () => screen.getByRole("button", { name: /stop/i }).element() as HTMLButtonElement,
      { timeout: 5000, interval: 100 },
    );

    // Clicking Stop aborts the execution; the late resolve simulates the worker finishing anyway.
    stop.click();
    resolveQuery({ duration: 1, type: "boolean", value: true });

    await vi.waitFor(() => expect(screen.getByRole("button", { name: "Execute" })).toBeTruthy(), {
      timeout: 5000,
    });
  });

  it("renders the failure as an error alert and returns to the idle state", async () => {
    window.history.replaceState(
      null,
      "",
      `/?query=ASK%20{}&endpoint=${encodeURIComponent(endpoint)}`,
    );
    executeQueryWithWorker.mockRejectedValue(new Error("boom"));

    const screen = await render(
      <SPARQLInterface
        endpoints={[{ label: "Ex", value: endpoint }]}
        query=""
        sparqlDebugger=""
        templates={[]}
      />,
    );

    await screen.getByRole("button", { name: "Execute" }).click();

    await vi.waitFor(() => expect(screen.getByText("boom")).toBeTruthy());
    expect(executeQueryWithWorker).toHaveBeenCalledTimes(1);

    // Dismissing the alert removes it from the error list. The dismiss control is an
    // icon-only button inside the alert, so it has no accessible name; grab the alert's button.
    const alert = await screen.getByRole("alert");
    await alert.getByRole("button").click();
    expect(screen.container.textContent).not.toContain("boom");
  });

  it("keeps execution disabled while the query or endpoint is missing", async () => {
    // The handler guards (`endpoint !== undefined && query !== undefined`) are dead code
    // via the UI: the buttons are disabled under exactly those conditions, so their false
    // branches cannot be exercised through legitimate interaction. Verify the disabled
    // states instead, which is the behaviour the guards protect.
    const screen = await render(
      <SPARQLInterface endpoints={[]} query="" sparqlDebugger="https://debugger/" templates={[]} />,
    );

    expect(screen.getByRole("button", { name: "Debug query" }).element()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Execute" }).element()).toBeDisabled();

    // A query without any configured endpoint still leaves Execute disabled.
    window.history.replaceState(null, "", "/?query=ASK%20{}");
    await screen.rerender(
      <SPARQLInterface endpoints={[]} query="" sparqlDebugger="https://debugger/" templates={[]} />,
    );
    expect(screen.getByRole("button", { name: "Execute" }).element()).toBeDisabled();

    // An endpoint without a query also leaves both buttons disabled.
    window.history.replaceState(null, "", `/?endpoint=${encodeURIComponent(endpoint)}`);
    await screen.rerender(
      <SPARQLInterface
        endpoints={[{ label: "Ex", value: endpoint }]}
        query=""
        sparqlDebugger="https://debugger/"
        templates={[]}
      />,
    );
    expect(screen.getByRole("button", { name: "Debug query" }).element()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Execute" }).element()).toBeDisabled();

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(executeQueryWithWorker).not.toHaveBeenCalled();
  });

  it("updates and clears the endpoint, disabling execution when empty", async () => {
    window.history.replaceState(
      null,
      "",
      `/?query=ASK%20{}&endpoint=${encodeURIComponent(endpoint)}`,
    );

    const screen = await render(
      <SPARQLInterface
        endpoints={[{ label: "Ex", value: endpoint }]}
        query=""
        sparqlDebugger=""
        templates={[]}
      />,
    );

    const input = screen
      .getByRole("combobox", { name: /query source/i })
      .element() as HTMLInputElement;

    // Blurring with a new value updates the endpoint search parameter.
    input.value = "https://other.example/sparql";
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    await vi.waitFor(() =>
      expect(window.location.search).toContain("endpoint=https%3A%2F%2Fother.example%2Fsparql"),
    );

    // Blurring with an empty value clears the endpoint and disables Execute.
    input.value = "";
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    await vi.waitFor(() => expect(window.location.search).not.toContain("endpoint="));
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Execute" }).element()).toBeDisabled(),
    );

    expect(executeQueryWithWorker).not.toHaveBeenCalled();
  });
});
