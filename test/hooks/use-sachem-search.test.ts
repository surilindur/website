import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import type { QueryResult } from "@/logic/types";
import type { SearchParametersSimilarity } from "@/logic/search";

const executeQueryWithWorker = vi.hoisted(() => vi.fn());
vi.mock("@/logic/queries", () => ({
  executeQueryWithWorker: (endpoint: string, query: string, signal: AbortSignal) =>
    executeQueryWithWorker(endpoint, query, signal),
}));

const generateSearchQuery = vi.hoisted(() => vi.fn());
vi.mock("@/logic/search", () => ({
  generateSearchQuery: (...args: unknown[]) => generateSearchQuery(...args),
}));

const serializeQuery = vi.hoisted(() => vi.fn());
vi.mock("@/logic/helpers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/logic/helpers")>()),
  serializeQuery: (...args: unknown[]) => serializeQuery(...args),
}));

import { useSachemSearch } from "@/hooks/use-sachem-search";

describe("useSachemSearch", () => {
  const endpoint = "https://example.org/sparql";

  const parameters = {
    type: "similarity",
    datasets: [],
    molfile: "",
    aromaticity: "http://bioinfo.uochb.cas.cz/rdf/v1.0/sachem#aromaticityDetect",
    tautomer: "http://bioinfo.uochb.cas.cz/rdf/v1.0/sachem#ignoreTautomers",
    intermediates: "http://bioinfo.uochb.cas.cz/rdf/v1.0/sachem#excludeIntermediates",
    threshold: 0.5,
    radius: 2,
  } satisfies SearchParametersSimilarity;

  const errorCb = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    generateSearchQuery.mockReturnValue({ type: "op" });
    serializeQuery.mockReturnValue("SELECT ?s WHERE { ?s ?p ?o }");
  });

  it("generates and executes the search query with offset and limit", async () => {
    const result: QueryResult = { duration: 42, type: "boolean", value: true };
    executeQueryWithWorker.mockResolvedValue(result);
    const hook = await renderHook(() => useSachemSearch(errorCb));

    await hook.act(() => hook.result.current.startSachemSearch(endpoint, parameters, 5, 10));

    expect(generateSearchQuery).toHaveBeenCalledWith(parameters, 5, 10);
    expect(executeQueryWithWorker).toHaveBeenCalledWith(
      endpoint,
      "SELECT ?s WHERE { ?s ?p ?o }",
      expect.any(AbortSignal),
    );
    await vi.waitFor(() => expect(hook.result.current.busy).toBe(false));
    expect(hook.result.current.result).toEqual(result);
    await hook.unmount();
  });

  it("clears the result before executing", async () => {
    // Run one settles fully, leaving a result on the hook.
    executeQueryWithWorker.mockResolvedValueOnce({ duration: 1, type: "boolean", value: true });
    const hook = await renderHook(() => useSachemSearch(errorCb));

    await hook.act(async () => hook.result.current.startSachemSearch(endpoint, parameters, 0, 10));
    await vi.waitFor(() => expect(hook.result.current.result).toBeDefined());

    // Run two stays in flight; the previous result is cleared immediately.
    let settle!: (value: QueryResult) => void;
    executeQueryWithWorker.mockImplementationOnce(
      () => new Promise<QueryResult>((resolve) => (settle = resolve)),
    );
    await hook.act(() => hook.result.current.startSachemSearch(endpoint, parameters, 10, 10));
    expect(hook.result.current.result).toBeUndefined();
    expect(hook.result.current.busy).toBe(true);

    settle({ duration: 2, type: "boolean", value: false });
    await vi.waitFor(() => expect(hook.result.current.busy).toBe(false));
    expect(hook.result.current.result).toEqual(expect.objectContaining({ duration: 2 }));

    await hook.unmount();
  });

  it("reports an execution failure as an error", async () => {
    executeQueryWithWorker.mockRejectedValue(new Error("boom"));
    const hook = await renderHook(() => useSachemSearch(errorCb));

    await hook.act(() => hook.result.current.startSachemSearch(endpoint, parameters, 0, 10));

    await vi.waitFor(() =>
      expect(errorCb).toHaveBeenCalledWith(expect.objectContaining({ message: "boom" })),
    );
    expect(hook.result.current.busy).toBe(false);
    expect(hook.result.current.result).toBeUndefined();
    await hook.unmount();
  });

  it("propagates a query generation failure synchronously without executing", async () => {
    generateSearchQuery.mockImplementation(() => {
      throw new Error("bad parameters");
    });
    const hook = await renderHook(() => useSachemSearch(errorCb));

    // The generator fails before any state changes, so the failure propagates synchronously.
    expect(() => hook.result.current.startSachemSearch(endpoint, parameters, 0, 10)).toThrow(
      "bad parameters",
    );

    expect(executeQueryWithWorker).not.toHaveBeenCalled();
    expect(errorCb).not.toHaveBeenCalled();
    // No run was started, so the busy state is never raised.
    expect(hook.result.current.busy).toBe(false);
    await hook.unmount();
  });

  it("aborts the in-flight search when stopped", async () => {
    const abortSpy = vi.fn();
    executeQueryWithWorker.mockImplementation(
      (_endpoint: string, _query: string, signal: AbortSignal) => {
        signal.addEventListener("abort", abortSpy);
        return new Promise<QueryResult>(() => {});
      },
    );
    const hook = await renderHook(() => useSachemSearch(errorCb));

    await hook.act(() => hook.result.current.startSachemSearch(endpoint, parameters, 0, 10));
    expect(hook.result.current.busy).toBe(true);
    await hook.act(() => hook.result.current.stopSachemSearch());

    expect(abortSpy).toHaveBeenCalledTimes(1);
    await hook.unmount();
  });

  it("discards the outcome of a superseded run", async () => {
    let rejectFirst!: (reason: Error) => void;
    executeQueryWithWorker.mockImplementationOnce(
      () => new Promise<QueryResult>((_, reject) => (rejectFirst = reject)),
    );

    const hook = await renderHook(() => useSachemSearch(errorCb));

    // Start the first run, then supersede it with a second one that stays in flight.
    let settleSecond!: (value: QueryResult) => void;
    executeQueryWithWorker.mockImplementationOnce(
      () => new Promise<QueryResult>((resolve) => (settleSecond = resolve)),
    );
    await hook.act(() => hook.result.current.startSachemSearch(endpoint, parameters, 0, 10));
    await hook.act(() => hook.result.current.startSachemSearch(endpoint, parameters, 10, 10));

    // The stale run fails after being superseded: its error and busy state are ignored.
    rejectFirst(new Error("stale boom"));
    settleSecond({ duration: 2, type: "boolean", value: false });
    await vi.waitFor(() => expect(hook.result.current.busy).toBe(false));
    // The stale rejection was ignored entirely: no error surfaced from it.
    expect(errorCb).not.toHaveBeenCalled();

    // Only the winning run's result survives.
    expect(hook.result.current.result).toEqual(expect.objectContaining({ duration: 2 }));
    await hook.unmount();
  });

  it("ignores stop when no search is in flight", async () => {
    const hook = await renderHook(() => useSachemSearch(errorCb));

    await expect(
      hook.act(async () => {
        hook.result.current.stopSachemSearch();
      }),
    ).resolves.not.toThrow();
    await hook.unmount();
  });

  it("aborts the superseded in-flight run when starting a new one", async () => {
    const signals: AbortSignal[] = [];
    executeQueryWithWorker.mockImplementation(
      (_endpoint: string, _query: string, signal: AbortSignal) => {
        signals.push(signal);
        return new Promise<QueryResult>(() => {}); // stays in flight
      },
    );
    const hook = await renderHook(() => useSachemSearch(errorCb));

    await hook.act(() => hook.result.current.startSachemSearch(endpoint, parameters, 0, 10));
    expect(signals[0]!.aborted).toBe(false);
    expect(hook.result.current.busy).toBe(true);

    // Starting again aborts the previous run before the new one starts.
    await hook.act(() => hook.result.current.startSachemSearch(endpoint, parameters, 10, 10));
    expect(signals[0]!.aborted).toBe(true);
    expect(signals).toHaveLength(2);
    expect(hook.result.current.busy).toBe(true);

    await hook.unmount();
    // Unmounting aborts the still in-flight second run.
    expect(signals[1]!.aborted).toBe(true);
  });
});
