import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseDebugMessage, startDebugSession, stopDebugSession } from "@/logic/debug";

const fetchSpy = vi.hoisted(() => vi.fn());

describe("debug", () => {
  const bugger = "https://debug.example.org/proxy";
  const endpoint = "https://example.org/sparql";
  const query = "SELECT ?s WHERE { ?s ?p ?o }";

  function createFakeEventSource(url: string) {
    return { url, close: vi.fn() };
  }

  beforeEach(() => {
    fetchSpy.mockReset();
    fetchSpy.mockResolvedValue({ ok: true, statusText: "OK", text: async () => "session-1" });
    vi.stubGlobal("fetch", fetchSpy);
    vi.stubGlobal(
      "EventSource",
      vi.fn(function (this: object, url: string) {
        Object.assign(this, createFakeEventSource(url));
      }),
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  describe("startDebugSession", () => {
    it("posts the query to the debugger and returns an event source for the session", async () => {
      const source = await startDebugSession(bugger, endpoint, query);

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining(bugger),
        expect.objectContaining({ method: "POST" }),
      );
      const body = (fetchSpy.mock.calls[0]![1] as RequestInit).body as URLSearchParams;
      expect(body.get("endpoint")).toBe(endpoint);
      expect(body.get("query")).toBe(query);
      const context = JSON.parse(body.get("requestcontext")!) as Record<string, unknown>;
      expect(context.endpoint).toBe(endpoint);
      expect(source).toBeInstanceOf(EventSource);
      expect((source as unknown as { url: string }).url).toBe(`${bugger}/session-1/sse`);
    });

    it("rejects when the debugger refuses to open a session", async () => {
      fetchSpy.mockReset();
      fetchSpy.mockResolvedValue({ ok: false, statusText: "Internal Server Error" });
      vi.stubGlobal("fetch", fetchSpy);

      await expect(startDebugSession(bugger, endpoint, query)).rejects.toThrow(
        `Opening debug session at ${bugger} failed: Internal Server Error`,
      );
    });
  });

  describe("stopDebugSession", () => {
    it("closes the event source and deletes the server-side session", async () => {
      const close = vi.fn();
      const source = { url: `${bugger}/session-1/sse`, close } as unknown as EventSource;

      await stopDebugSession(source);

      expect(close).toHaveBeenCalled();
      const [url, init] = fetchSpy.mock.calls[0]!;
      expect(String(url)).toBe(`${bugger}/session-1/delete`);
      expect(init).toEqual({ method: "POST" });
    });

    it("rejects when the server fails to delete the session", async () => {
      fetchSpy.mockReset();
      fetchSpy.mockResolvedValue({ ok: false, statusText: "Not Found" });
      vi.stubGlobal("fetch", fetchSpy);
      const source = { url: `${bugger}/session-1/sse`, close: vi.fn() } as unknown as EventSource;

      await expect(stopDebugSession(source)).rejects.toThrow(
        `Closing the debug session at ${new URL(`${bugger}/session-1/delete`)} failed: Not Found`,
      );
    });
  });

  describe("parseDebugMessage", () => {
    const source = createFakeEventSource(`${bugger}/session-1/sse`) as unknown as EventSource;
    const baseMessage = {
      queryId: 7,
      nodeId: 3,
      parentNodeId: 2,
      seqId: 1,
      startTime: 1_000,
      endTime: 4_000,
      endpoint: "https://sub.example.org/sparql",
      serviceCallId: 5,
      contentEncoding: [],
      contentType: [],
      resultType: null,
      httpStatus: 200,
      state: "SUCCESS" as const,
      resultsCount: 42,
    };

    it("maps a finished message to a node with its duration and download URLs", () => {
      expect(parseDebugMessage(source, baseMessage)).toEqual({
        state: "SUCCESS",
        id: 3,
        endpoint: "https://sub.example.org/sparql",
        startTime: 1_000,
        resultsCount: 42,
        duration: 3_000,
        requestDownloadUrl: `${bugger}/session-1/call/3/request`,
        responseDownloadUrl: `${bugger}/session-1/call/3/response`,
      });
    });

    it("uses the current time when the message has not ended yet", () => {
      const now = vi.spyOn(Date, "now").mockReturnValue(9_000);
      try {
        const node = parseDebugMessage(source, {
          ...baseMessage,
          endTime: null,
          resultsCount: null,
        });

        expect(node.duration).toBe(8_000);
        expect(node.resultsCount).toBeUndefined();
      } finally {
        now.mockRestore();
      }
    });
  });
});
