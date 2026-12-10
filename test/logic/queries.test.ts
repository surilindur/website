import type * as RDF from "@rdfjs/types";
import { DataFactory } from "rdf-data-factory";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { executeQueryWithWorker } from "@/logic/queries";

describe("queries", () => {
  const dataFactory = new DataFactory();
  const endpoint = "https://example.org/sparql";

  let current: ReturnType<typeof createFakeWorker>;

  beforeEach(() => {
    vi.stubGlobal(
      "Worker",
      class {
        addEventListener(type: string, listener: EventListener) {
          current.worker.addEventListener(type, listener);
        }
        removeEventListener(type: string, listener: EventListener) {
          current.worker.removeEventListener(type, listener);
        }
        postMessage(message: unknown) {
          current.worker.postMessage(message);
        }
        terminate() {
          current.worker.terminate();
        }
        get url(): string {
          return "/worker.ts";
        }
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  function createFakeWorker(onQuery?: (message: unknown) => void) {
    const listeners = new Map<string, EventListener[]>();
    const worker = {
      addEventListener(type: string, listener: EventListener) {
        const typeListeners = listeners.get(type) ?? [];
        if (!typeListeners.includes(listener)) typeListeners.push(listener);
        listeners.set(type, typeListeners);
      },
      removeEventListener(type: string, listener: EventListener) {
        const typeListeners = listeners.get(type) ?? [];
        listeners.set(
          type,
          typeListeners.filter((existing) => existing !== listener),
        );
      },
      postMessage(message: unknown) {
        // The real message handlers are only attached once the constructor has
        // returned, so defer delivery to a microtask.
        Promise.resolve().then(() => onQuery?.(message));
      },
      terminate: vi.fn(),
    };
    return {
      worker: worker as unknown as Worker & { terminate: ReturnType<typeof vi.fn> },
      post: (data: unknown) =>
        [...(listeners.get("message") ?? [])].forEach((listener) =>
          listener({ data } as MessageEvent),
        ),
      fire: (type: string, event: Event) =>
        [...(listeners.get(type) ?? [])].forEach((listener) => listener(event)),
      hasListener(type: string): boolean {
        return (listeners.get(type) ?? []).length > 0;
      },
    };
  }

  describe("executeQueryWithWorker", () => {
    it("resolves a bindings result", async () => {
      current = createFakeWorker((message) => {
        expect(message).toEqual({
          type: "query",
          query: "SELECT ?s WHERE { ?s ?p ?o }",
          endpoint,
        });
        current.post({ type: "type", value: "bindings" });
        current.post({
          type: "bindings",
          bindings: { s: dataFactory.namedNode("https://example.org/s") },
        });
        current.post({
          type: "bindings",
          bindings: { s: dataFactory.namedNode("https://example.org/t") },
        });
        current.post({ type: "end" });
      });

      const result = await executeQueryWithWorker(
        endpoint,
        "SELECT ?s WHERE { ?s ?p ?o }",
        new AbortController().signal,
      );

      expect(result).toEqual({
        duration: expect.any(Number),
        type: "bindings",
        bindings: [
          expect.objectContaining({ get: expect.any(Function) }),
          expect.objectContaining({ get: expect.any(Function) }),
        ],
        variables: [dataFactory.variable("s")],
      });
      expect((result as { bindings: RDF.Bindings[] }).bindings[0].get("s")).toEqual(
        dataFactory.namedNode("https://example.org/s"),
      );
      expect(current.worker.terminate).toHaveBeenCalled();
    });

    it("resolves a boolean result", async () => {
      current = createFakeWorker(() => {
        current.post({ type: "type", value: "boolean" });
        current.post({ type: "boolean", value: true });
        current.post({ type: "end" });
      });

      const result = await executeQueryWithWorker(
        endpoint,
        "ASK { ?s ?p ?o }",
        new AbortController().signal,
      );

      expect(result).toEqual({ duration: expect.any(Number), type: "boolean", value: true });
      expect(current.worker.terminate).toHaveBeenCalled();
    });

    it("resolves a quads result", async () => {
      const quad = dataFactory.quad(
        dataFactory.namedNode("https://example.org/s"),
        dataFactory.namedNode("https://example.org/p"),
        dataFactory.literal("o"),
      );
      current = createFakeWorker(() => {
        current.post({ type: "type", value: "quads" });
        current.post({ type: "quad", quad });
        current.post({ type: "quad", quad });
        current.post({ type: "end" });
      });

      const result = await executeQueryWithWorker(
        endpoint,
        "CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }",
        new AbortController().signal,
      );

      expect(result).toEqual({ duration: expect.any(Number), type: "quads", quads: [quad, quad] });
      expect(current.worker.terminate).toHaveBeenCalled();
    });

    it("resolves empty bindings when no binding messages were received", async () => {
      current = createFakeWorker(() => {
        current.post({ type: "type", value: "bindings" });
        current.post({ type: "end" });
      });

      const result = await executeQueryWithWorker(
        endpoint,
        "SELECT ?s WHERE { ?s ?p ?o }",
        new AbortController().signal,
      );

      expect(result).toEqual({
        duration: expect.any(Number),
        type: "bindings",
        bindings: [],
        variables: [dataFactory.variable("s")],
      });
    });

    it("resolves empty quads when no quad messages were received", async () => {
      current = createFakeWorker(() => {
        current.post({ type: "type", value: "quads" });
        current.post({ type: "end" });
      });

      const result = await executeQueryWithWorker(
        endpoint,
        "CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }",
        new AbortController().signal,
      );

      expect(result).toEqual({ duration: expect.any(Number), type: "quads", quads: [] });
    });

    it("resolves a void result", async () => {
      current = createFakeWorker(() => {
        current.post({ type: "end" });
      });

      const result = await executeQueryWithWorker(
        endpoint,
        "INSERT DATA { }",
        new AbortController().signal,
      );

      expect(result).toEqual({ duration: expect.any(Number), type: "void" });
      expect(current.worker.terminate).toHaveBeenCalled();
    });

    it("rejects with an Error on an error message", async () => {
      current = createFakeWorker(() => {
        current.post({ type: "error", name: "CommunicationError", message: "boom" });
      });

      const promise = executeQueryWithWorker(endpoint, "ASK { }", new AbortController().signal);

      await expect(promise).rejects.toThrow("boom");
      expect(current.worker.terminate).toHaveBeenCalled();
    });

    it("rejects with a fallback when the error has no message", async () => {
      current = createFakeWorker(() => {
        current.post({ type: "error" } as never);
      });

      const promise = executeQueryWithWorker(endpoint, "ASK { }", new AbortController().signal);

      await expect(promise).rejects.toThrow("query failed");
      expect(current.worker.terminate).toHaveBeenCalled();
    });

    it("rejects on an invalid message type", async () => {
      current = createFakeWorker(() => {
        current.post({ type: "bogus" });
      });

      const promise = executeQueryWithWorker(endpoint, "ASK { }", new AbortController().signal);

      await expect(promise).rejects.toThrow("Invalid event type bogus");
      expect(current.worker.terminate).toHaveBeenCalled();
    });

    it("rejects on a worker error event", async () => {
      current = createFakeWorker(() => {
        current.fire("error", { error: new Error("worker crash") } as never);
      });

      const controller = new AbortController();
      const promise = executeQueryWithWorker(endpoint, "ASK { }", controller.signal);

      await expect(promise).rejects.toThrow("worker crash");
      expect(current.worker.terminate).toHaveBeenCalled();
      // The failure path must clean up all listeners.
      expect(current.hasListener("error")).toBe(false);
      expect(current.hasListener("message")).toBe(false);
      expect(current.hasListener("abort")).toBe(false);
    });

    it("rejects on a worker error event without an error object", async () => {
      current = createFakeWorker(() => {
        current.fire("error", {} as never);
      });

      const promise = executeQueryWithWorker(endpoint, "ASK { }", new AbortController().signal);

      await expect(promise).rejects.toThrow("Worker error");
      expect(current.worker.terminate).toHaveBeenCalled();
    });

    it("rejects on a worker messageerror event", async () => {
      current = createFakeWorker(() => {
        current.fire("messageerror", new MessageEvent("messageerror"));
      });

      const promise = executeQueryWithWorker(endpoint, "ASK { }", new AbortController().signal);

      await expect(promise).rejects.toThrow("worker message failed");
      expect(current.worker.terminate).toHaveBeenCalled();
    });

    it("rejects when the request is aborted", async () => {
      current = createFakeWorker();
      const controller = new AbortController();
      const promise = executeQueryWithWorker(endpoint, "ASK { }", controller.signal);

      controller.abort();

      await expect(promise).rejects.toThrow("Query terminated");
      expect(current.worker.terminate).toHaveBeenCalled();
    });

    it("rejects when the signal is already aborted", async () => {
      current = createFakeWorker(() => {
        current.post({ type: "boolean", value: true });
        current.post({ type: "end" });
      });
      const controller = new AbortController();
      controller.abort();

      const promise = executeQueryWithWorker(endpoint, "ASK { }", controller.signal);

      await expect(promise).rejects.toThrow("Terminated before execution started");
      expect(current.worker.terminate).toHaveBeenCalled();
    });
  });
});
