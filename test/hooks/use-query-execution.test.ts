import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import type { QueryResult } from "@/logic/types";

const executeQueryWithWorker = vi.hoisted(() => vi.fn());

vi.mock("@/logic/queries", () => ({
  executeQueryWithWorker: (endpoint: string, query: string, signal: AbortSignal) =>
    executeQueryWithWorker(endpoint, query, signal),
}));

import { useQueryExecution } from "@/hooks/use-query-execution";

describe("useQueryExecution", () => {
  const endpoint = "https://example.org/sparql";
  const query = "SELECT ?s WHERE { ?s ?p ?o }";

  const errorCb = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("executes the query with a fresh abort signal and reports the result", async () => {
    const result: QueryResult = { duration: 42, type: "boolean", value: true };
    executeQueryWithWorker.mockResolvedValue(result);
    const hook = await renderHook(() => useQueryExecution(errorCb));

    await hook.act(() => hook.result.current.startQueryExecution(endpoint, query));

    expect(executeQueryWithWorker).toHaveBeenCalledWith(endpoint, query, expect.any(AbortSignal));
    await vi.waitFor(() => expect(hook.result.current.busy).toBe(false));
    expect(hook.result.current.result).toEqual(result);
    await hook.unmount();
  });

  it("clears the result before executing", async () => {
    // Run one settles fully, leaving a result on the hook.
    executeQueryWithWorker.mockResolvedValueOnce({ duration: 1, type: "boolean", value: true });
    const hook = await renderHook(() => useQueryExecution(errorCb));

    await hook.act(async () => hook.result.current.startQueryExecution(endpoint, query));
    await vi.waitFor(() => expect(hook.result.current.result).toBeDefined());

    // Run two stays in flight; the previous result is cleared immediately.
    let settle!: (value: QueryResult) => void;
    executeQueryWithWorker.mockImplementationOnce(
      () => new Promise<QueryResult>((resolve) => (settle = resolve)),
    );
    await hook.act(() => hook.result.current.startQueryExecution(endpoint, query));
    expect(hook.result.current.result).toBeUndefined();
    expect(hook.result.current.busy).toBe(true);

    settle({ duration: 2, type: "boolean", value: false });
    await vi.waitFor(() => expect(hook.result.current.busy).toBe(false));
    expect(hook.result.current.result).toEqual(expect.objectContaining({ duration: 2 }));

    await hook.unmount();
  });

  it("clears a settled result when resetResult is called", async () => {
    executeQueryWithWorker.mockResolvedValue({ duration: 1, type: "boolean", value: true });
    const hook = await renderHook(() => useQueryExecution(errorCb));

    await hook.act(async () => hook.result.current.startQueryExecution(endpoint, query));
    await vi.waitFor(() => expect(hook.result.current.result).toBeDefined());

    await hook.act(() => hook.result.current.resetResult());
    expect(hook.result.current.result).toBeUndefined();
    await hook.unmount();
  });

  it("reports the query failure as an error", async () => {
    executeQueryWithWorker.mockRejectedValue(new Error("boom"));
    const hook = await renderHook(() => useQueryExecution(errorCb));

    await hook.act(() => hook.result.current.startQueryExecution(endpoint, query));

    await vi.waitFor(() =>
      expect(errorCb).toHaveBeenCalledWith(expect.objectContaining({ message: "boom" })),
    );
    expect(hook.result.current.busy).toBe(false);
    expect(hook.result.current.result).toBeUndefined();
    await hook.unmount();
  });

  it("aborts the in-flight query when stopped", async () => {
    const abortSpy = vi.fn();
    executeQueryWithWorker.mockImplementation(
      (_endpoint: string, _query: string, signal: AbortSignal) => {
        signal.addEventListener("abort", abortSpy);
        return new Promise<QueryResult>(() => {});
      },
    );
    const hook = await renderHook(() => useQueryExecution(errorCb));

    await hook.act(() => hook.result.current.startQueryExecution(endpoint, query));
    expect(hook.result.current.busy).toBe(true);
    await hook.act(() => hook.result.current.stopQueryExecution());

    expect(abortSpy).toHaveBeenCalledTimes(1);
    await hook.unmount();
  });

  it("discards the outcome of a superseded run", async () => {
    // The first run stays in flight; its rejection lands after being superseded.
    let rejectFirst!: (reason: Error) => void;
    executeQueryWithWorker.mockImplementationOnce(
      () => new Promise<QueryResult>((_, reject) => (rejectFirst = reject)),
    );

    const hook = await renderHook(() => useQueryExecution(errorCb));

    // Start the first run, then supersede it with a second one that stays in flight.
    let settleSecond!: (value: QueryResult) => void;
    executeQueryWithWorker.mockImplementationOnce(
      () => new Promise<QueryResult>((resolve) => (settleSecond = resolve)),
    );
    await hook.act(() => hook.result.current.startQueryExecution(endpoint, query));
    await hook.act(() => hook.result.current.startQueryExecution(endpoint, query));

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

  it("discards a superseded run's successful outcome", async () => {
    // The first run stays in flight; its resolution lands after being superseded.
    let settleFirst!: (value: QueryResult) => void;
    executeQueryWithWorker.mockImplementationOnce(
      () => new Promise<QueryResult>((resolve) => (settleFirst = resolve)),
    );

    const hook = await renderHook(() => useQueryExecution(errorCb));
    await hook.act(() => hook.result.current.startQueryExecution(endpoint, query));

    // Supersede it with a second run that stays in flight.
    executeQueryWithWorker.mockImplementationOnce(() => new Promise<QueryResult>(() => {}));
    await hook.act(() => hook.result.current.startQueryExecution(endpoint, query));

    // The stale run resolves after being superseded: its result is ignored.
    settleFirst({ duration: 1, type: "boolean", value: true });
    await vi.waitFor(() => expect(hook.result.current.busy).toBe(false));
    // No result was reported by the stale run — only the initial clear.
    expect(hook.result.current.result).toBeUndefined();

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
    const hook = await renderHook(() => useQueryExecution(errorCb));

    await hook.act(() => hook.result.current.startQueryExecution(endpoint, query));
    expect(signals[0]!.aborted).toBe(false);
    expect(hook.result.current.busy).toBe(true);

    // Starting again aborts the previous run before the new one starts.
    await hook.act(() => hook.result.current.startQueryExecution(endpoint, query));
    expect(signals[0]!.aborted).toBe(true);
    expect(signals).toHaveLength(2);
    expect(hook.result.current.busy).toBe(true);

    await hook.unmount();
    // Unmounting aborts the still in-flight second run.
    expect(signals[1]!.aborted).toBe(true);
  });

  it("ignores stop when no query is in flight", async () => {
    const hook = await renderHook(() => useQueryExecution(errorCb));

    await expect(
      hook.act(async () => {
        hook.result.current.stopQueryExecution();
      }),
    ).resolves.not.toThrow();
    await hook.unmount();
  });
});
