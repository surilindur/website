import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { collectQueryExamples } from "@/logic/examples";
import { bindingsFactory, dataFactory as sharedDataFactory } from "@/logic/helpers";

const executeQueryWithWorkerSpy = vi.hoisted(() => vi.fn());
vi.mock("@/logic/queries", () => ({
  executeQueryWithWorker: (endpoint: string, query: string, signal: AbortSignal) =>
    executeQueryWithWorkerSpy(endpoint, query, signal),
}));

describe("examples", () => {
  const endpoint = "https://example.org/sparql";

  beforeEach(() => {
    executeQueryWithWorkerSpy.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("collects the query examples from the worker bindings", async () => {
    executeQueryWithWorkerSpy.mockResolvedValue({
      duration: 1,
      type: "bindings",
      bindings: [
        bindingsFactory.fromRecord({
          comment: sharedDataFactory.literal("First example"),
          content: sharedDataFactory.literal("SELECT ?s WHERE { ?s ?p ?o }"),
        }),
        bindingsFactory.fromRecord({
          comment: sharedDataFactory.literal("Second example"),
          content: sharedDataFactory.literal("ASK { ?s ?p ?o }"),
        }),
      ],
      variables: [],
    });

    const examples = await collectQueryExamples(endpoint, new AbortController().signal);

    expect(examples).toEqual([
      { label: "First example", value: "SELECT ?s WHERE { ?s ?p ?o }" },
      { label: "Second example", value: "ASK { ?s ?p ?o }" },
    ]);
    expect(executeQueryWithWorkerSpy).toHaveBeenCalledWith(
      endpoint,
      expect.any(String),
      expect.any(AbortSignal),
    );
  });

  it("serializes a SELECT query for the examples", async () => {
    executeQueryWithWorkerSpy.mockResolvedValue({
      duration: 1,
      type: "bindings",
      bindings: [],
      variables: [],
    });

    await collectQueryExamples(endpoint, new AbortController().signal);

    const serialized = executeQueryWithWorkerSpy.mock.calls[0][1] as string;

    expect(serialized).toContain("SELECT");
    expect(serialized).toContain("<http://www.w3.org/1999/02/22-rdf-syntax-ns#type>");
    expect(serialized).toContain("<http://www.w3.org/ns/shacl#SPARQLExecutable>");
    expect(serialized).toContain(`<${endpoint}>`);
  });

  it("returns an empty list when no bindings were received", async () => {
    executeQueryWithWorkerSpy.mockResolvedValue({
      duration: 1,
      type: "bindings",
      bindings: [],
      variables: [],
    });

    const examples = await collectQueryExamples(endpoint, new AbortController().signal);

    expect(examples).toEqual([]);
  });

  it("throws on a non-bindings result", async () => {
    executeQueryWithWorkerSpy.mockResolvedValue({ duration: 1, type: "boolean", value: false });

    const promise = collectQueryExamples(endpoint, new AbortController().signal);

    await expect(promise).rejects.toThrow("Invalid result type boolean for examples query");
  });
});
