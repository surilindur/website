import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

const loadOverview = vi.hoisted(() => vi.fn());
type OverviewOptions = { onEndpointChoice?: (url: string) => void };
const SparqlOverviewMock = vi.hoisted(() =>
  vi.fn(function (
    _container: HTMLElement,
    _endpoints: unknown,
    _prefixes: unknown,
    options: OverviewOptions,
  ) {
    return { destroy: vi.fn(), options };
  }),
);

vi.mock("@sib-swiss/sparql-overview", () => ({
  loadOverview,
  SparqlOverview: SparqlOverviewMock,
}));

import { SchemaOverview } from "@/views/schema-overview";

describe("SchemaOverview", () => {
  const endpoint = "https://example.org/idsm";

  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    loadOverview.mockReset();
    SparqlOverviewMock.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it("loads the overview and shows its status while loading", async () => {
    let reportProgress: (status: string) => void = () => {};
    loadOverview.mockImplementation(
      (_endpoint: string, options: { onProgress: typeof reportProgress }) => {
        reportProgress = options.onProgress;
        return new Promise(() => {});
      },
    );

    const screen = await render(<SchemaOverview endpoints={[{ label: "Ex", value: endpoint }]} />);

    expect(screen.getByText("Initializing schema overview...")).toBeTruthy();
    expect(loadOverview).toHaveBeenCalledWith(endpoint, expect.anything());

    reportProgress("Parsing statistics...");
    await vi.waitFor(() => expect(screen.getByText("Parsing statistics...")).toBeTruthy());
  });

  it("renders the overview into the container when loading resolves", async () => {
    loadOverview.mockResolvedValue({ voidBindings: {}, prefixes: {} } as never);

    const screen = await render(<SchemaOverview endpoints={[{ label: "Ex", value: endpoint }]} />);

    await vi.waitFor(() => {
      expect(SparqlOverviewMock).toHaveBeenCalled();
      expect(screen.getByText("Initializing schema overview...")).not.toBeInTheDocument();
    });
  });

  it("shows the chosen endpoint when onEndpointChoice is called", async () => {
    const replaceState = vi.spyOn(window.history, "replaceState").mockImplementation(() => {});
    loadOverview.mockResolvedValue({ voidBindings: {}, prefixes: {} } as never);

    await render(<SchemaOverview endpoints={[{ label: "Ex", value: endpoint }]} />);

    await vi.waitFor(() => expect(SparqlOverviewMock).toHaveBeenCalled());
    const [, , , options] = SparqlOverviewMock.mock.calls[0];
    expect((options as any).endpointChoices).toEqual([{ url: endpoint, name: "Ex" }]);
    options.onEndpointChoice?.("https://example.org/other");

    await vi.waitFor(() => {
      const replaced = replaceState.mock.calls.some(([, , url]) =>
        String(url).includes("endpoint=https%3A%2F%2Fexample.org%2Fother"),
      );
      expect(replaced).toBe(true);
    });

    // the effect runs again with the new endpoint, replacing the overview
    await vi.waitFor(() => {
      expect(loadOverview).toHaveBeenLastCalledWith("https://example.org/other", expect.anything());
    });

    replaceState.mockRestore();
  });

  it("reports the failure to load as an error alert", async () => {
    loadOverview.mockRejectedValue(new Error("no statistics"));

    const screen = await render(<SchemaOverview endpoints={[{ label: "Ex", value: endpoint }]} />);

    await vi.waitFor(() => expect(screen.getByText("no statistics")).toBeTruthy());

    // dismissing the alert removes it from the list of errors
    await screen.getByRole("alert").getByRole("button").click();
    await vi.waitFor(() => {
      expect(screen.getByRole("alert")).toHaveLength(0);
    });
  });

  it("ignores a pending request that is aborted by unmounting", async () => {
    let settleLoad: (result: PromiseLike<unknown>) => void = () => {};
    loadOverview.mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          settleLoad = (result) => result.then(resolve, reject);
        }),
    );

    // the request stays pending while the component unmounts, aborting its
    // signal, so a late resolution is discarded by all the aborted guards:
    // no overview is rendered and no error is reported
    const view = await render(<SchemaOverview endpoints={[{ label: "Ex", value: endpoint }]} />);
    expect(loadOverview).toHaveBeenCalledTimes(1);
    await view.unmount();
    settleLoad(Promise.resolve({ voidBindings: {}, prefixes: {} }));
    // let the promise chain settle before asserting on its outcome
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(SparqlOverviewMock).not.toHaveBeenCalled();

    // the request stays pending while the component unmounts again, this time
    // rejecting late: the aborted guard in .catch keeps the error out of sight
    const failing = await render(<SchemaOverview endpoints={[{ label: "Ex", value: endpoint }]} />);
    expect(loadOverview).toHaveBeenCalledTimes(2);
    await failing.unmount();
    settleLoad(Promise.reject(new Error("late failure")));
    // let the promise chain settle before asserting on its outcome
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.querySelectorAll("[role=alert]")).toHaveLength(0);
  });
});
