import { type MockedFunction, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import type { QueryDebugMessage, QueryDebugNode } from "@/logic/types";

const startDebugSession = vi.hoisted(() => vi.fn());
const stopDebugSession = vi.hoisted(() => vi.fn());

vi.mock("@/logic/debug", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/logic/debug")>();
  return {
    ...actual,
    startDebugSession: (...args: [string, string, string]) => startDebugSession(...args),
    stopDebugSession: (...args: [EventSource]) => stopDebugSession(...args),
  };
});

import { useDebugSession } from "@/hooks/use-debug-session";

describe("useDebugSession", () => {
  class FakeEventSource {
    static CLOSED = 2;

    readyState = 0;
    url = "https://debug.example.org/proxy/session-1/sse";
    close = vi.fn(() => {
      this.readyState = 2;
    });
    private listeners = new Map<string, Set<(ev: unknown) => void>>();

    addEventListener(type: string, listener: (ev: unknown) => void): void {
      if (!this.listeners.has(type)) {
        this.listeners.set(type, new Set());
      }
      this.listeners.get(type)!.add(listener);
    }

    dispatch(type: string, event: unknown = {}): void {
      for (const listener of this.listeners.get(type) ?? []) {
        listener(event);
      }
    }
  }

  function message(overrides: Partial<QueryDebugMessage> = {}): QueryDebugMessage {
    return {
      queryId: 7,
      nodeId: 3,
      parentNodeId: null as unknown as number,
      seqId: 1,
      startTime: 1_000,
      endTime: 4_000,
      endpoint: "https://sub.example.org/sparql",
      serviceCallId: 5,
      contentEncoding: [],
      contentType: [],
      resultType: null,
      httpStatus: 200,
      state: "SUCCESS",
      resultsCount: 42,
      ...overrides,
    };
  }

  const bugger = "https://debug.example.org/proxy";
  const endpoint = "https://example.org/sparql";
  const query = "SELECT ?s WHERE { ?s ?p ?o }";

  const errorCb = vi.fn();

  // The tree object is mutated in place, so snapshots are taken when needed.
  function lastTree(hook: {
    result: { current: ReturnType<typeof useDebugSession> };
  }): QueryDebugNode {
    return hook.result.current.result!.tree;
  }

  let source: FakeEventSource;

  beforeEach(() => {
    vi.clearAllMocks();
    source = new FakeEventSource();
    startDebugSession.mockResolvedValue(source);
  });

  async function setup() {
    const hook = await renderHook(() => useDebugSession(errorCb));
    await hook.act(() => hook.result.current.startDebugSession(endpoint, query, bugger));
    // Busy stays true while the session is open until it closes or errors.
    expect(hook.result.current.busy).toBe(true);
    return hook;
  }

  it("opens the debug session on the debugger", async () => {
    const hook = await setup();

    expect(startDebugSession).toHaveBeenCalledWith(bugger, endpoint, query);
    // Busy stays set while an open session is still running without a root success.
    expect(hook.result.current.busy).toBe(true);
    await hook.unmount();
  });

  it("reports the node tree as nodes are discovered and closes on root success", async () => {
    const hook = await setup();

    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(message({ nodeId: 1, startTime: 0, state: "IN_PROGRESS" })),
      }),
    );
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(
          message({ nodeId: 2, parentNodeId: 1, startTime: 2_000, state: "IN_PROGRESS" }),
        ),
      }),
    );
    let tree = lastTree(hook);
    expect(tree).toEqual(
      expect.objectContaining({
        id: 1,
        state: "IN_PROGRESS",
        children: [expect.objectContaining({ id: 2 })],
      }),
    );

    await hook.act(() =>
      source.dispatch("message", { data: JSON.stringify(message({ nodeId: 1, startTime: 0 })) }),
    );
    tree = lastTree(hook);
    // The root node succeeds and the session closes, cancelling any in-flight child.
    expect(tree).toEqual(
      expect.objectContaining({
        id: 1,
        state: "SUCCESS",
        children: [expect.objectContaining({ id: 2, state: "CANCELLED" })],
      }),
    );
    expect(source.close).toHaveBeenCalledTimes(1);
    expect(hook.result.current.busy).toBe(false);
    await hook.unmount();
  });

  it("marks in-flight nodes as cancelled and reports an error on a CANCELLED state", async () => {
    const hook = await setup();

    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(message({ startTime: 0, state: "IN_PROGRESS" })),
      }),
    );
    await hook.act(() =>
      source.dispatch("message", { data: JSON.stringify(message({ state: "CANCELLED" })) }),
    );

    expect(errorCb).toHaveBeenCalledWith(new Error("Debugging cancelled"));
    expect(lastTree(hook).state).toBe("CANCELLED");
    expect(source.close).toHaveBeenCalledTimes(1);
    expect(hook.result.current.busy).toBe(false);
  });

  it("marks in-flight nodes as errored and reports an error on an ERROR state", async () => {
    const hook = await setup();

    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(message({ startTime: 0, state: "IN_PROGRESS" })),
      }),
    );
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(message({ state: "ERROR", httpStatus: 503 })),
      }),
    );

    expect(errorCb).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Debugging failed with HTTP 503" }),
    );
    expect(lastTree(hook).state).toBe("ERROR");
    expect(source.close).toHaveBeenCalledTimes(1);
    expect(hook.result.current.busy).toBe(false);
  });

  it("reports the source error event and closes the session on abort", async () => {
    const hook = await setup();

    await hook.act(() => source.dispatch("error"));
    await hook.act(() => hook.result.current.stopDebugSession());

    expect(errorCb).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Query debugging failed" }),
    );
    expect(source.close).toHaveBeenCalledTimes(1);
    expect(hook.result.current.busy).toBe(false);
  });

  it("adds nodes after existing children to the parent's children array", async () => {
    const hook = await setup();

    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(message({ nodeId: 1, startTime: 0, state: "IN_PROGRESS" })),
      }),
    );
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(
          message({ nodeId: 2, parentNodeId: 1, startTime: 1_000, state: "IN_PROGRESS" }),
        ),
      }),
    );
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(
          message({ nodeId: 3, parentNodeId: 1, startTime: 2_000, state: "IN_PROGRESS" }),
        ),
      }),
    );

    const tree = lastTree(hook);
    expect(tree.children?.map((child) => child.id)).toEqual([2, 3]);
    expect(source.close).not.toHaveBeenCalled();
    await hook.unmount();
  });

  it("keeps the session open until the tree root node succeeds", async () => {
    const hook = await setup();

    // Node 2 arrives first and becomes the tree root; node 1 attaches to it.
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(message({ nodeId: 2, startTime: 0, state: "IN_PROGRESS" })),
      }),
    );
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(
          message({ nodeId: 1, parentNodeId: 2, startTime: 1_000, state: "SUCCESS" }),
        ),
      }),
    );

    const tree = lastTree(hook);
    expect(tree.id).toBe(2);
    expect(tree.children?.map((child) => child.state)).toEqual(["SUCCESS"]);
    expect(source.close).not.toHaveBeenCalled();

    // The session closes once the actual tree root succeeds.
    await hook.act(() =>
      source.dispatch("message", { data: JSON.stringify(message({ nodeId: 2, startTime: 0 })) }),
    );
    expect(source.close).toHaveBeenCalledTimes(1);
    await hook.unmount();
  });

  it("reports an error and stops being busy when the session fails to open", async () => {
    startDebugSession.mockRejectedValueOnce(new Error("boom"));
    const hook = await renderHook(() => useDebugSession(errorCb));
    await hook.act(() => hook.result.current.startDebugSession(endpoint, query, bugger));

    await vi.waitFor(() =>
      expect(errorCb).toHaveBeenCalledWith(expect.objectContaining({ message: "boom" })),
    );
    // A failed open never reaches closeSession, so busy is cleared exactly once.
    expect(hook.result.current.busy).toBe(false);
    await hook.unmount();
  });

  it("clears a settled debug result when resetResult is called", async () => {
    const hook = await setup();

    // Deliver a root success so the session closes and a result is set.
    await hook.act(() =>
      source.dispatch("message", { data: JSON.stringify(message({ nodeId: 1, startTime: 0 })) }),
    );
    expect(hook.result.current.result).toBeDefined();

    await hook.act(() => hook.result.current.resetResult());
    expect(hook.result.current.result).toBeUndefined();
    await hook.unmount();
  });

  it("ignores stop when no session is in flight", async () => {
    const hook = await renderHook(() => useDebugSession(errorCb));

    await expect(
      hook.act(async () => {
        hook.result.current.stopDebugSession();
      }),
    ).resolves.not.toThrow();
    await hook.unmount();
  });

  it("reports an error on an unparseable debug message and closes the session", async () => {
    const hook = await setup();

    await hook.act(() => source.dispatch("message", { data: "not json" }));

    expect(errorCb).toHaveBeenCalledWith(new Error("Failed to parse debug message"));
    expect(source.close).toHaveBeenCalledTimes(1);
    expect(hook.result.current.busy).toBe(false);
  });

  it("keeps the session open when a root update matches an unknown node id", async () => {
    const hook = await setup();

    // Tree root is node 1; report success for another known child instead.
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(message({ nodeId: 1, startTime: 0 })),
      }),
    );
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(
          message({ nodeId: 2, parentNodeId: 1, startTime: 1_000, endTime: 2_000 }),
        ),
      }),
    );

    expect(lastTree(hook).children?.map((child) => child.id)).toEqual([2]);
    // Node 2 finished within its reported endTime window.
    expect(lastTree(hook).children?.[0]?.duration).toBe(1_000);
    expect(source.close).not.toHaveBeenCalled();
    await hook.unmount();
  });

  it("records the duration of in-flight nodes when a later update arrives", async () => {
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(9_000) as MockedFunction<typeof Date.now>;

    const hook = await setup();

    // Node 1 becomes the tree root and stays in flight.
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(message({ nodeId: 1, startTime: 5_000, state: "IN_PROGRESS" })),
      }),
    );
    // The update for the existing node settles it and finalises its duration.
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(message({ nodeId: 1, startTime: 5_000, endTime: null })),
      }),
    );

    // With no endTime reported yet, the node's duration is derived from the mocked clock.
    expect(lastTree(hook).duration).toBe(9_000 - 5_000);
    expect(lastTree(hook).state).toBe("SUCCESS");
    expect(source.close).toHaveBeenCalledTimes(1);
    nowSpy.mockRestore();
    await hook.unmount();
  });

  it("cancels the session and closes the source when stopped", async () => {
    const hook = await setup();

    // Mark the root as in flight so closing finalises it as cancelled.
    await hook.act(() =>
      source.dispatch("message", {
        data: JSON.stringify(message({ startTime: 0, state: "IN_PROGRESS" })),
      }),
    );
    await hook.act(() => hook.result.current.stopDebugSession());

    expect(lastTree(hook).state).toBe("CANCELLED");
    expect(source.close).toHaveBeenCalledTimes(1);
    expect(hook.result.current.busy).toBe(false);
  });

  it("abandons a late-arriving session when the component unmounted first", async () => {
    // Keep the session pending until after unmount so no listener is installed yet.
    let openSession!: (value: FakeEventSource) => void;
    startDebugSession.mockImplementationOnce(
      () =>
        new Promise<FakeEventSource>((resolve) => {
          openSession = resolve;
        }),
    );

    const hook = await renderHook(() => useDebugSession(errorCb));
    hook.result.current.startDebugSession(endpoint, query, bugger);

    await vi.waitFor(() => expect(startDebugSession).toHaveBeenCalled());
    // Unmount while the session is still pending; unmount aborts the controller.
    await hook.unmount();

    // The session now opens late: it must be abandoned server-side without closing.
    openSession(source);
    await vi.waitFor(() => expect(stopDebugSession).toHaveBeenCalledWith(source));
    expect(source.close).not.toHaveBeenCalled();
  });

  it("abandons a session superseded while still pending, even when the server cleanup fails", async () => {
    // Keep the first session pending so no listener is installed yet.
    let openFirst!: (value: FakeEventSource) => void;
    startDebugSession.mockImplementationOnce(
      () =>
        new Promise<FakeEventSource>((resolve) => {
          openFirst = resolve;
        }),
    );
    const staleSource = new FakeEventSource();

    const hook = await renderHook(() => useDebugSession(errorCb));
    await hook.act(() => hook.result.current.startDebugSession(endpoint, query, bugger));
    await vi.waitFor(() => expect(startDebugSession).toHaveBeenCalledTimes(1));

    // Start a second session; it aborts the first run's controller while pending.
    await hook.act(() => hook.result.current.startDebugSession(endpoint, query, bugger));
    await vi.waitFor(() => expect(startDebugSession).toHaveBeenCalledTimes(2));

    // The server-side cleanup rejects: the abandoned run swallows it and stays quiet.
    stopDebugSession.mockRejectedValueOnce(new Error("gone"));
    openFirst(staleSource);
    await vi.waitFor(() => expect(stopDebugSession).toHaveBeenCalledWith(staleSource));

    expect(staleSource.close).not.toHaveBeenCalled();
    // The abandoned run is discarded silently and never touches the busy flag again.
    expect(hook.result.current.busy).toBe(true);
    await hook.unmount();
  });

  it("closes the session only once when it is stopped repeatedly", async () => {
    const hook = await setup();

    await hook.act(() => source.dispatch("error"));
    // The error event already closed the session; stopping again must be a no-op.
    await hook.act(() => hook.result.current.stopDebugSession());

    expect(source.close).toHaveBeenCalledTimes(1);
    expect(hook.result.current.busy).toBe(false);
  });
});
