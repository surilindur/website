import type * as RDF from "@rdfjs/types";
import { DataFactory } from "rdf-data-factory";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const fetcherSpy = vi.hoisted(() => ({
  getQueryType: vi.fn(),
  fetchAsk: vi.fn(),
  fetchTriples: vi.fn(),
  fetchBindings: vi.fn(),
  fetchUpdate: vi.fn(),
}));

vi.mock("fetch-sparql-endpoint", () => ({
  SparqlEndpointFetcher: class {
    getQueryType = fetcherSpy.getQueryType;
    fetchAsk = fetcherSpy.fetchAsk;
    fetchTriples = fetcherSpy.fetchTriples;
    fetchBindings = fetcherSpy.fetchBindings;
    fetchUpdate = fetcherSpy.fetchUpdate;
  },
}));

import "@/logic/worker";

describe("worker", () => {
  const dataFactory = new DataFactory();
  const endpoint = "https://example.org/sparql";

  function asyncStream<T>(values: T[]): AsyncIterable<T> {
    let index = 0;
    const iterator = {
      [Symbol.asyncIterator]() {
        return this;
      },
      next() {
        if (index < values.length) {
          return Promise.resolve({ value: values[index++], done: false });
        }
        return Promise.resolve({ value: undefined as never, done: true });
      },
    };
    return iterator as AsyncIterable<T>;
  }

  beforeAll(() => {
    vi.spyOn(globalThis, "postMessage").mockImplementation(() => undefined);
    fetcherSpy.getQueryType.mockReturnValue("SELECT");
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  function dispatch(data: unknown) {
    globalThis.dispatchEvent(new MessageEvent("message", { data }));
  }

  async function waitForMessages(expected: number): Promise<unknown[]> {
    await vi.waitFor(() => {
      expect(globalThis.postMessage).toHaveBeenCalledTimes(expected);
    });
    const messages = vi.mocked(globalThis.postMessage).mock.calls.map(([message]) => message);
    vi.mocked(globalThis.postMessage).mockClear();
    return messages;
  }

  it("posts the type, each binding and an end message for a SELECT query", async () => {
    fetcherSpy.getQueryType.mockReturnValue("SELECT");
    const s = dataFactory.variable("s");
    fetcherSpy.fetchBindings.mockResolvedValue(
      asyncStream([new Map([[s, dataFactory.namedNode("https://example.org/s1")]])]),
    );

    dispatch({ type: "query", query: "SELECT ?s WHERE { ?s ?p ?o }", endpoint });

    expect(fetcherSpy.fetchBindings).toHaveBeenCalledWith(endpoint, "SELECT ?s WHERE { ?s ?p ?o }");
    expect(await waitForMessages(3)).toEqual([
      { type: "type", value: "bindings" },
      {
        type: "bindings",
        bindings: new Map([[s, dataFactory.namedNode("https://example.org/s1")]]),
      },
      { type: "end" },
    ]);
  });

  it("posts the type, the boolean value and an end message for an ASK query", async () => {
    fetcherSpy.getQueryType.mockReturnValue("ASK");
    fetcherSpy.fetchAsk.mockResolvedValue(true);

    dispatch({ type: "query", query: "ASK { ?s ?p ?o }", endpoint });

    expect(fetcherSpy.fetchAsk).toHaveBeenCalledWith(endpoint, "ASK { ?s ?p ?o }");
    expect(await waitForMessages(3)).toEqual([
      { type: "type", value: "boolean" },
      { type: "boolean", value: true },
      { type: "end" },
    ]);
  });

  it("posts the type, each quad and an end message for a CONSTRUCT query", async () => {
    fetcherSpy.getQueryType.mockReturnValue("CONSTRUCT");
    const quad = dataFactory.quad(
      dataFactory.namedNode("https://example.org/s"),
      dataFactory.namedNode("https://example.org/p"),
      dataFactory.literal("o"),
    );
    fetcherSpy.fetchTriples.mockResolvedValue(asyncStream<RDF.Quad>([quad, quad]));

    dispatch({ type: "query", query: "CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }", endpoint });

    expect(fetcherSpy.fetchTriples).toHaveBeenCalledWith(
      endpoint,
      "CONSTRUCT { ?s ?p ?o } WHERE { ?s ?p ?o }",
    );
    expect(await waitForMessages(4)).toEqual([
      { type: "type", value: "quads" },
      { type: "quad", quad },
      { type: "quad", quad },
      { type: "end" },
    ]);
  });

  it("posts the type and an end message for a void query", async () => {
    fetcherSpy.getQueryType.mockReturnValue("UNKNOWN");
    fetcherSpy.fetchUpdate.mockResolvedValue(undefined);

    dispatch({ type: "query", query: "INSERT DATA { }", endpoint });

    expect(fetcherSpy.fetchUpdate).toHaveBeenCalledWith(endpoint, "INSERT DATA { }");
    expect(await waitForMessages(2)).toEqual([{ type: "type", value: "void" }, { type: "end" }]);
  });

  it("posts an error message when the query fails", async () => {
    fetcherSpy.getQueryType.mockReturnValue("SELECT");
    fetcherSpy.fetchBindings.mockRejectedValue(new Error("boom"));

    dispatch({ type: "query", query: "SELECT ?s WHERE { ?s ?p ?o }", endpoint });

    expect(await waitForMessages(2)).toEqual([
      { type: "type", value: "bindings" },
      { type: "error", name: "Error", message: "boom" },
    ]);
  });

  it("posts an error message for a non-Error rejection", async () => {
    fetcherSpy.getQueryType.mockReturnValue("ASK");
    fetcherSpy.fetchAsk.mockRejectedValue("boom");

    dispatch({ type: "query", query: "ASK { ?s ?p ?o }", endpoint });

    expect(await waitForMessages(2)).toEqual([
      { type: "type", value: "boolean" },
      { type: "error", message: "boom" },
    ]);
  });

  it("does not post an error message for an aborted query", async () => {
    fetcherSpy.getQueryType.mockReturnValue("SELECT");
    fetcherSpy.fetchBindings.mockRejectedValue(new DOMException("aborted", "AbortError"));

    dispatch({ type: "query", query: "SELECT ?s WHERE { ?s ?p ?o }", endpoint });

    expect(await waitForMessages(1)).toEqual([{ type: "type", value: "bindings" }]);
  });

  it("posts an error message for an invalid message type", async () => {
    dispatch({ type: "bogus" });

    expect(await waitForMessages(1)).toEqual([
      { type: "error", message: "Invalid message type bogus" },
    ]);
  });
});
