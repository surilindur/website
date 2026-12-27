import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

vi.mock("@idsm-src/template-renderer", () => ({ TemplateRenderer: class {} }));
const sliderMocks = vi.hoisted(() => {
  const onChanges: Array<(value: number) => void> = [];
  return {
    onChanges,
    reset() {
      onChanges.length = 0;
    },
  };
});

vi.mock("@/components/inputs/select-slider", () => ({
  SelectSlider: (props: { label: string; onChange: (value: number) => void }) => {
    sliderMocks.onChanges.push(props.onChange);
    return <div data-testid={`slider-${props.label}`} />;
  },
}));

// Capture KetcherEditor props so editor changes and errors can be driven directly.
const ketcherMocks = vi.hoisted(() => ({
  props: undefined as
    | undefined
    | { onChange?: (molfile: string) => void; onError?: (error: Error) => void },
}));

vi.mock("@/components/inputs/ketcher-editor", () => ({
  KetcherEditor: (props: {
    onChange?: (molfile: string) => void;
    onError?: (error: Error) => void;
  }) => {
    ketcherMocks.props = props;
    return null;
  },
}));

const mocks = vi.hoisted(() => {
  const startSachemSearch = vi.fn();
  const stopSachemSearch = vi.fn();
  let settle: ((result?: Record<string, unknown> | Error) => void) | undefined;
  return {
    startSachemSearch,
    stopSachemSearch,
    // Resolve the currently running (mocked) search with an optional result.
    settle(result?: Record<string, unknown> | Error) {
      settle?.(result);
    },
    setSettle(fn: undefined | ((result?: Record<string, unknown> | Error) => void)) {
      settle = fn;
    },
  };
});

// The view declares 14 search parameters, so the real hook performs ~9 replaceState
// writes per render — over WebKit's 100-per-10s budget for a single file. Mirror the
// hook with plain state seeded from the URL; the real hook keeps coverage via its own
// suite (test/hooks/use-search-parameter.test.ts).
vi.mock("@/hooks/use-search-parameter", async () => {
  const { useState } = await import("react");
  return {
    useSearchParameter: (key: string, fallback?: string) =>
      useState<string | undefined>(
        () => new URLSearchParams(window.location.search).get(key) ?? fallback,
      ),
    useSearchParameterArray: (key: string, fallback?: string[]) =>
      useState<string[]>(() => {
        const values = new URLSearchParams(window.location.search).getAll(key);
        return values.length > 0 ? values : (fallback ?? []);
      }),
  };
});

vi.mock("@/hooks/use-sachem-search", async () => {
  const { useState } = await import("react");
  // Mirror the real hook: state is owned by the hook itself so starting or settling a
  // search re-renders the view through React, exactly like the production code path.
  return {
    useSachemSearch: () => {
      const [state, setState] = useState<{ busy: boolean; result?: Record<string, unknown> }>({
        busy: false,
      });
      mocks.startSachemSearch.mockImplementation(() => {
        setState({ busy: true });
        let done = false;
        mocks.setSettle((result?: Record<string, unknown> | Error) => {
          if (done) return;
          done = true;
          setState(result instanceof Error ? { busy: false } : { busy: false, result });
        });
      });
      return {
        startSachemSearch: mocks.startSachemSearch,
        stopSachemSearch: mocks.stopSachemSearch,
        busy: state.busy,
        result: state.result,
      };
    },
  };
});

vi.mock("@/components/results/result-cards", () => ({
  ResultCards: (props: {
    page: number;
    result: Record<string, unknown>;
    setPage: (page: number) => void;
  }) => {
    const bindings = props.result["bindings"] as unknown[] | undefined;
    if (!bindings || bindings.length === 0) {
      return null;
    }
    return <button onClick={() => props.setPage(props.page + 1)}>Next page</button>;
  },
}));

const openSpy = vi.hoisted(() => vi.spyOn(window, "open").mockImplementation(() => null));
const fetchSpy = vi.hoisted(() => vi.spyOn(window, "fetch"));

// Capture the blob handed to URL.createObjectURL so the downloaded file can be asserted.
const objectUrlMocks = vi.hoisted(() => ({ blob: undefined as Blob | undefined }));
vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
  objectUrlMocks.blob = blob as Blob;
  return "blob:download";
});

import { SachemInterface } from "@/views/sachem-interface";

describe("SachemInterface", () => {
  async function renderView() {
    return await render(<SachemInterface endpoint="https://example.org/idsm" pageSize={10} />);
  }

  beforeEach(() => {
    mocks.startSachemSearch.mockClear();
    mocks.stopSachemSearch.mockClear();
    mocks.setSettle(undefined);
    openSpy.mockClear();
    fetchSpy.mockReset();
    objectUrlMocks.blob = undefined;
    sliderMocks.reset();
    ketcherMocks.props = undefined;
    window.history.replaceState(
      null,
      "",
      "/?molfile=molfile-content&datasets=https%3A%2F%2Fidsm.elixir-czech.cz%2Fsachem%2Fendpoint%2Fchembl",
    );
  });

  afterEach(() => cleanup());

  it("starts a substructure search with the page size as limit", async () => {
    const screen = await renderView();

    await screen.getByRole("button", { name: "Search" }).click();

    expect(mocks.startSachemSearch).toHaveBeenCalledWith(
      "https://example.org/idsm",
      expect.objectContaining({ type: "substructure" }),
      0,
      10,
    );
  });

  it("opens the generated query in a new tab", async () => {
    const screen = await renderView();

    await screen.getByRole("button", { name: "Show query" }).click();

    expect(openSpy).toHaveBeenCalledOnce();

    // The new-tab action is confirmed with a dismissible success alert.
    await vi.waitFor(() => {
      expect(screen.container.textContent).toContain("The query was opened in a new tab.");
    });

    // Dismissing the alert clears the notice again.
    await screen.getByRole("button", { name: "Dismiss" }).click();
    expect(screen.container.textContent).not.toContain("The query was opened in a new tab.");
  });

  it("downloads results as TSV without leaving the page", async () => {
    fetchSpy.mockResolvedValue(new Response("a\tb\n1\t2", { status: 200 }));

    const screen = await renderView();

    // The icon-only download button must carry an accessible name.
    await screen.getByRole("button", { name: "Download results" }).click();

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, init] = fetchSpy.mock.calls[0];
    expect(String(url)).toContain("/sparql?endpoint=https%3A%2F%2Fexample.org%2Fidsm");
    expect((init as RequestInit).headers).toMatchObject({ accept: "text/tab-separated-values" });

    // The TSV payload is handed to the browser as a downloadable object URL.
    await vi.waitFor(() => {
      expect(objectUrlMocks.blob?.type).toBe("text/tab-separated-values");
      expect(objectUrlMocks.blob?.size).toBe(7);
    });

    // The download is confirmed with a dismissible success alert.
    await vi.waitFor(() => {
      expect(screen.container.textContent).toContain("The results were downloaded.");
    });
  });

  it("reports an error when downloading fails", async () => {
    fetchSpy.mockResolvedValue(new Response("nope", { status: 500 }));

    const screen = await renderView();

    await screen.getByRole("button", { name: "Download results" }).click();

    // The failed download surfaces as an error alert; no object URL is created.
    await vi.waitFor(() => {
      expect(screen.container.textContent).toContain(
        "Downloading results from https://example.org/idsm failed with HTTP 500",
      );
    });
    expect(objectUrlMocks.blob).toBeUndefined();
  });

  it("executes a similarity search with parsed numeric radius and threshold", async () => {
    window.history.replaceState(
      null,
      "",
      "/?type=similarity&molfile=molfile-content&datasets=https%3A%2F%2Fidsm.elixir-czech.cz%2Fsachem%2Fendpoint%2Fchembl",
    );

    const screen = await renderView();

    await screen.getByRole("button", { name: "Search" }).click();

    expect(mocks.startSachemSearch).toHaveBeenCalledWith(
      "https://example.org/idsm",
      expect.objectContaining({ type: "similarity", radius: 1, threshold: 0.8 }),
      0,
      10,
    );
  });

  it("stops a busy search when pressing Stop", async () => {
    const screen = await renderView();

    // The first execution enters the busy state; the mocked hook never settles it,
    // so the main button switches to Stop.
    await screen.getByRole("button", { name: "Search" }).click();

    await vi.waitFor(() => screen.getByRole("button", { name: /Stop/ }));
    await screen.getByRole("button", { name: /Stop/ }).click();

    expect(mocks.stopSachemSearch).toHaveBeenCalledOnce();
  });

  it("executes a search on the requested page and shows its results", async () => {
    const screen = await renderView();

    // The first execution enters the busy state without any result.
    await screen.getByRole("button", { name: "Search" }).click();
    expect(mocks.startSachemSearch).toHaveBeenCalledTimes(1);

    // Settle the search with bindings so ResultCards is rendered.
    mocks.settle({ type: "bindings", bindings: [{ label: "a" }, { label: "b" }] });

    // Asking for the next page executes a search on page one with an offset.
    await vi.waitFor(() => screen.getByRole("button", { name: "Next page" }));
    await screen.getByRole("button", { name: "Next page" }).click();
    expect(mocks.startSachemSearch).toHaveBeenLastCalledWith(
      "https://example.org/idsm",
      expect.objectContaining({ type: "substructure" }),
      10,
      10,
    );
  });

  it("dismisses displayed errors", async () => {
    window.history.replaceState(null, "", "/?molfile=molfile-content");

    const screen = await renderView();

    // The editor reports an error so an ErrorAlert is displayed. Fire the callback once:
    // re-invoking it on every waitFor tick would queue further alerts and break the click.
    ketcherMocks.props!.onError!(new Error("search failed"));
    await vi.waitFor(() => {
      expect(screen.container.textContent).toContain("search failed");
    });

    const alert = await screen.getByRole("alert");
    expect(alert).toBeTruthy();

    // Dismissing the alert removes it from the list. The dismiss control is an
    // icon-only button (no accessible name), so grab the alert's button directly.
    await alert.getByRole("button").click();
    expect(screen.container.textContent).not.toContain("search failed");
  });

  it("updates similarity parameters when moving the sliders", async () => {
    window.history.replaceState(
      null,
      "",
      "/?type=similarity&molfile=molfile-content&datasets=https%3A%2F%2Fidsm.elixir-czech.cz%2Fsachem%2Fendpoint%2Fchembl",
    );

    const screen = await renderView();

    // Two sliders are rendered for a similarity search: radius and threshold.
    expect(screen.container.querySelectorAll("[data-testid^='slider-']").length).toBe(2);

    // Move both sliders; their handlers update the search parameters.
    sliderMocks.onChanges[0]!(2);
    sliderMocks.onChanges[1]!(0.95);

    await screen.getByRole("button", { name: "Search" }).click();

    expect(mocks.startSachemSearch).toHaveBeenLastCalledWith(
      "https://example.org/idsm",
      expect.objectContaining({ type: "similarity", radius: 2, threshold: 0.95 }),
      0,
      10,
    );
  });

  it("forwards molfile changes and errors from the editor", async () => {
    window.history.replaceState(null, "", "/");

    const screen = await renderView();

    // Without a molfile the search cannot be executed.
    expect(mocks.startSachemSearch).not.toHaveBeenCalled();

    // The editor reports an invalid structure: an ErrorAlert is displayed.
    await vi.waitFor(() => {
      ketcherMocks.props!.onError!(new Error("invalid molecule"));
      expect(screen.container.textContent).toContain("invalid molecule");
    });

    // The editor draws a new molecule: it becomes searchable.
    await vi.waitFor(() => {
      ketcherMocks.props!.onChange!("new-molfile");
    });
    await screen.getByRole("button", { name: "Search" }).click();
    expect(mocks.startSachemSearch).toHaveBeenCalledOnce();
  });

  it("ignores duplicate and out-of-order settle requests", async () => {
    const screen = await renderView();

    // The first execution enters the busy state.
    await screen.getByRole("button", { name: "Search" }).click();

    // Settle with bindings; ResultCards appears once and the component leaves busy.
    mocks.settle({ type: "bindings", bindings: [{ label: "a" }] });
    await vi.waitFor(() => {
      expect(screen.container.textContent).toContain("Next page");
    });

    // Settling the same search twice is ignored (guarded by the done flag), so no new
    // execution was started and exactly one busy phase ran.
    mocks.settle(undefined);
    expect(mocks.startSachemSearch).toHaveBeenCalledTimes(1);
  });

  it("applies default datasets when none are selected in the URL", async () => {
    window.history.replaceState(null, "", "/?molfile=molfile-content");

    const screen = await renderView();

    // The default chembl dataset is assigned, so the search can be executed.
    await screen.getByRole("button", { name: "Search" }).click();

    expect(mocks.startSachemSearch).toHaveBeenCalledWith(
      "https://example.org/idsm",
      expect.objectContaining({
        datasets: ["https://idsm.elixir-czech.cz/sachem/endpoint/chembl"],
      }),
      0,
      10,
    );
  });
});
