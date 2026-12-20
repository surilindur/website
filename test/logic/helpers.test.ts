import type * as RDF from "@rdfjs/types";
import { describe, expect, it } from "vitest";
import {
  dataFactory,
  formatDuration,
  getProjectedVariables,
  parseQuery,
  recordToBindings,
  serializeQuery,
  toError,
} from "@/logic/helpers";

describe("helpers", () => {
  describe("toError", () => {
    it("returns the same instance when the value is an error", () => {
      const error = new Error("boom");

      expect(toError(error)).toBe(error);
    });

    it("wraps a string in an error", () => {
      const result = toError("something went wrong");

      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe("something went wrong");
    });

    it.each([null, undefined])("maps %s to an unknown error", (value) => {
      const result = toError(value);

      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe("Unknown error");
    });

    it("serializes a plain object into the message", () => {
      const result = toError({ code: 42 });

      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe('{"code":42}');
    });

    it("falls back to String for values that cannot be serialized", () => {
      const value: Record<string, unknown> = {};
      value.self = value;

      const result = toError(value);

      expect(result).toBeInstanceOf(Error);
      expect(result.message).toBe("[object Object]");
    });
  });

  describe("getProjectedVariables", () => {
    it("returns the variables projected by a SELECT query", () => {
      const variables = getProjectedVariables("SELECT ?s ?o WHERE { ?s ?p ?o }");

      expect(variables.map((v: RDF.Variable) => v.value)).toEqual(["s", "o"]);
    });

    it("returns the single projected variable of a projection query", () => {
      const variables = getProjectedVariables("SELECT ?s WHERE { ?s ?p ?o }");

      expect(variables.map((v: RDF.Variable) => v.value)).toEqual(["s"]);
    });

    it("returns all in-scope variables for a star projection", () => {
      const variables = getProjectedVariables("SELECT * WHERE { ?s ?p ?o }");

      expect(variables.map((v: RDF.Variable) => v.value).sort()).toEqual(["o", "p", "s"]);
    });
  });

  describe("recordToBindings", () => {
    it("converts a record into bindings", () => {
      const record = {
        s: dataFactory.namedNode("http://example.org/s"),
        o: dataFactory.literal("foo"),
      };
      const bindings = recordToBindings(record);

      expect(Array.from(bindings.keys()).map((v: RDF.Variable) => v.value)).toEqual(["s", "o"]);
      expect(bindings.get("s")).toEqual(dataFactory.namedNode("http://example.org/s"));
    });
  });

  describe("parseQuery", () => {
    it("parses a query into an algebra operation", () => {
      const op = parseQuery("SELECT ?s WHERE { ?s ?p ?o }");

      expect(op).toBeDefined();
    });
  });

  describe("serializeQuery", () => {
    it("round-trips a parsed query back to SPARQL", () => {
      const serialized = serializeQuery(
        parseQuery("SELECT ?s WHERE { ?s <http://example.org/p> ?o }"),
      );

      expect(serialized).toContain("?s");
      expect(serialized).toContain("<http://example.org/p>");
    });
  });

  describe("formatDuration", () => {
    it("formats milliseconds as seconds with two decimals", () => {
      expect(formatDuration(1234)).toBe("1.23");
      expect(formatDuration(0)).toBe("0.00");
    });

    it("pads whole numbers of seconds", () => {
      expect(formatDuration(2000)).toBe("2.00");
    });
  });
});
