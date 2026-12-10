import type * as RDF from "@rdfjs/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  collectProperties,
  collectSuperAndSubClasses,
  generatePropertyQuery,
  generateSuperAndSubClassQuery,
} from "@/logic/inspector";
import { bindingsFactory, dataFactory as sharedDataFactory, serializeQuery } from "@/logic/helpers";
import type { Datum } from "@/logic/hierarchy";

const executeQueryWithWorkerSpy = vi.hoisted(() => vi.fn());
vi.mock("@/logic/queries", () => ({
  executeQueryWithWorker: (endpoint: string, query: string, signal: AbortSignal) =>
    executeQueryWithWorkerSpy(endpoint, query, signal),
}));

describe("inspector", () => {
  const endpoint = "https://example.org/sparql";
  const uri = "http://example.org/Compound";
  const signal = new AbortController().signal;

  beforeEach(() => {
    executeQueryWithWorkerSpy.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("generatePropertyQuery", () => {
    it("generates a sliced projection of the subject properties", () => {
      const serialized = serializeQuery(generatePropertyQuery(uri, 10, 25));

      expect(serialized).toContain("SELECT");
      expect(serialized).toContain("?predicate");
      expect(serialized).toContain("?object");
      expect(serialized).toContain(`<${uri}>`);
    });

    it("applies the specified offset and limit", () => {
      const serialized = serializeQuery(generatePropertyQuery(uri, 3, 5));

      expect(serialized).toMatch(/LIMIT\s+5/i);
      expect(serialized).toMatch(/OFFSET\s+3/i);
    });
  });

  describe("generateSuperAndSubClassQuery", () => {
    it("collects the labels of super and subclasses in a single query", () => {
      const serialized = serializeQuery(generateSuperAndSubClassQuery(uri));

      expect(serialized).toContain("SELECT");
      expect(serialized.toUpperCase()).toContain("DISTINCT");
      expect(serialized).toContain("?type");
      expect(serialized).toContain("?class");
      expect(serialized).toContain("?label");
      expect(serialized).toContain("?class_label");
      expect(serialized).toContain("<http://www.w3.org/2000/01/rdf-schema#subClassOf>");
      expect(serialized).toContain(`<${uri}>`);
    });

    it("distinguishes the superclass and subclass branches", () => {
      const serialized = serializeQuery(generateSuperAndSubClassQuery(uri));

      expect(serialized).toMatch(/"superclass"/);
      expect(serialized).toMatch(/"subclass"/);
    });
  });

  describe("collectProperties", () => {
    it("returns the predicate and object terms of every binding", async () => {
      executeQueryWithWorkerSpy.mockResolvedValue({
        duration: 1,
        type: "bindings",
        bindings: [
          bindingsFactory.fromRecord({
            predicate: sharedDataFactory.namedNode("http://example.org/name"),
            object: sharedDataFactory.literal("Caffeine"),
          }),
          bindingsFactory.fromRecord({
            predicate: sharedDataFactory.namedNode("http://example.org/weight"),
            object: sharedDataFactory.literal("194.19"),
          }),
        ],
        variables: [],
      });

      const properties = await collectProperties(endpoint, uri, 0, 10, signal);

      expect(properties).toEqual([
        {
          predicate: sharedDataFactory.namedNode("http://example.org/name"),
          object: sharedDataFactory.literal("Caffeine"),
        },
        {
          predicate: sharedDataFactory.namedNode("http://example.org/weight"),
          object: sharedDataFactory.literal("194.19"),
        },
      ]);
    });

    it("executes the property query against the endpoint", async () => {
      executeQueryWithWorkerSpy.mockResolvedValue({
        duration: 1,
        type: "bindings",
        bindings: [],
        variables: [],
      });

      await collectProperties(endpoint, uri, 5, 20, signal);

      const serialized = executeQueryWithWorkerSpy.mock.calls[0][1] as string;

      expect(executeQueryWithWorkerSpy).toHaveBeenCalledWith(endpoint, expect.any(String), signal);
      expect(serialized).toContain(`<${uri}>`);
      expect(serialized).toMatch(/LIMIT\s+20/i);
      expect(serialized).toMatch(/OFFSET\s+5/i);
    });

    it("returns undefined terms for missing variables", async () => {
      executeQueryWithWorkerSpy.mockResolvedValue({
        duration: 1,
        type: "bindings",
        bindings: [bindingsFactory.fromRecord({ object: sharedDataFactory.literal("Caffeine") })],
        variables: [],
      });

      const properties = await collectProperties(endpoint, uri, 0, 10, signal);

      expect(properties).toEqual([
        { predicate: undefined, object: sharedDataFactory.literal("Caffeine") },
      ]);
    });

    it("throws on a non-bindings result", async () => {
      executeQueryWithWorkerSpy.mockResolvedValue({ duration: 1, type: "void" });

      const promise = collectProperties(endpoint, uri, 0, 10, signal);

      await expect(promise).rejects.toThrow("Invalid result type void for properties query");
    });
  });

  describe("collectSuperAndSubClasses", () => {
    it("separates the parents and children of the class", async () => {
      executeQueryWithWorkerSpy.mockResolvedValue({
        duration: 1,
        type: "bindings",
        bindings: [
          bindingsFactory.fromRecord({
            type: sharedDataFactory.literal("superclass"),
            class: sharedDataFactory.namedNode("http://example.org/ChemicalEntity"),
            class_label: sharedDataFactory.literal("Chemical entity"),
            label: sharedDataFactory.literal("Compound"),
          }),
          bindingsFactory.fromRecord({
            type: sharedDataFactory.literal("subclass"),
            class: sharedDataFactory.namedNode("http://example.org/Molecule"),
            class_label: sharedDataFactory.literal("Molecule"),
            label: sharedDataFactory.literal("Compound"),
          }),
        ],
        variables: [],
      });

      const { parents, children } = await collectSuperAndSubClasses(endpoint, uri, signal);

      expect(parents).toEqual([
        { id: uri, label: "Compound", relation: "self" },
        {
          id: "http://example.org/ChemicalEntity",
          label: "Chemical entity",
          relation: "superclass",
          parentId: uri,
        },
      ] satisfies Datum[]);
      expect(children).toEqual([
        { id: uri, label: "Compound", relation: "self" },
        {
          id: "http://example.org/Molecule",
          label: "Molecule",
          relation: "subclass",
          parentId: uri,
        },
      ] satisfies Datum[]);
    });

    it("falls back to the class URI when no label is available", async () => {
      executeQueryWithWorkerSpy.mockResolvedValue({
        duration: 1,
        type: "bindings",
        bindings: [
          bindingsFactory.fromRecord({
            type: sharedDataFactory.literal("superclass"),
            class: sharedDataFactory.namedNode("http://example.org/ChemicalEntity"),
          }),
          bindingsFactory.fromRecord({
            type: sharedDataFactory.literal("subclass"),
            class: sharedDataFactory.namedNode("http://example.org/Molecule"),
          }),
        ],
        variables: [],
      });

      const { parents, children } = await collectSuperAndSubClasses(endpoint, uri, signal);

      expect(parents.at(-1)).toEqual({
        id: "http://example.org/ChemicalEntity",
        label: "http://example.org/ChemicalEntity",
        relation: "superclass",
        parentId: uri,
      });
      expect(children.at(-1)).toEqual({
        id: "http://example.org/Molecule",
        label: "http://example.org/Molecule",
        relation: "subclass",
        parentId: uri,
      });
    });

    it("only returns the self node when no classes are found", async () => {
      executeQueryWithWorkerSpy.mockResolvedValue({
        duration: 1,
        type: "bindings",
        bindings: [],
        variables: [],
      });

      const { parents, children } = await collectSuperAndSubClasses(endpoint, uri, signal);

      expect(parents).toEqual([{ id: uri, label: uri, relation: "self" }]);
      expect(children).toEqual([{ id: uri, label: uri, relation: "self" }]);
    });

    it("executes the classes query against the endpoint", async () => {
      executeQueryWithWorkerSpy.mockResolvedValue({
        duration: 1,
        type: "bindings",
        bindings: [],
        variables: [],
      });

      await collectSuperAndSubClasses(endpoint, uri, signal);

      const serialized = executeQueryWithWorkerSpy.mock.calls[0][1] as string;

      expect(executeQueryWithWorkerSpy).toHaveBeenCalledWith(endpoint, expect.any(String), signal);
      expect(serialized).toContain("<http://www.w3.org/2000/01/rdf-schema#subClassOf>");
    });

    it("throws on a non-bindings result", async () => {
      executeQueryWithWorkerSpy.mockResolvedValue({
        duration: 1,
        type: "quads",
        quads: [] as RDF.Quad[],
      });

      const promise = collectSuperAndSubClasses(endpoint, uri, signal);

      await expect(promise).rejects.toThrow("Invalid result type quads for classes query");
    });
  });
});
