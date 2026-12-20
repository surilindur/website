import { LanguageSupport, foldNodeProp } from "@codemirror/language";
import { getStyleTags, tags as t } from "@lezer/highlight";
import { describe, expect, it } from "vitest";
import { sparql } from "@/logic/sparql";

describe("sparql", () => {
  interface NodeEntry {
    name: string;
    tagNames: readonly string[] | null;
  }

  function collectNodes(text: string): NodeEntry[] {
    const entries: NodeEntry[] = [];

    sparql()
      .language.parser.parse(text)
      .iterate({
        enter(node) {
          const style = getStyleTags(node);
          entries.push({
            name: node.name,
            tagNames: style ? style.tags.map((tag) => (tag as any).name) : null,
          });
          return true;
        },
      });

    return entries;
  }

  function foldOf(name: string, text: string): { from: number; to: number } | null | undefined {
    let fold: { from: number; to: number } | null | undefined;

    sparql()
      .language.parser.parse(text)
      .iterate({
        enter(node) {
          if (node.name === name) {
            const prop = node.type.prop(foldNodeProp);
            fold = typeof prop === "function" ? prop(node.node, {} as any) : null;
          }
          return true;
        },
      });

    return fold;
  }

  it("returns a language support wrapping the configured language", () => {
    const support = sparql();

    expect(support).toBeInstanceOf(LanguageSupport);
    expect(support.language.parser).toBeDefined();
    expect((support.extension as []).length).toBeGreaterThan(0);
  });

  describe("style tags", () => {
    it.each([
      ["SELECT ?s WHERE { ?s ex:p 'lit' }", "SELECT", (t.keyword as any).name],
      ["SELECT ?s WHERE { ?s ex:p 'lit' }", "String", (t.string as any).name],
      ["SELECT ?a WHERE { ?a ex:p 10 }", "Integer", (t.integer as any).name],
      [
        "PREFIX ex: <http://example.org/> SELECT ?s WHERE { GRAPH <urn:x> { ?s ?p ?o } } LIMIT 10",
        "Iri",
        (t.url as any).name,
      ],
    ])("tags %s nodes as %s", (text, name, tag) => {
      expect(
        collectNodes(text).some((entry) => entry.name === name && entry.tagNames?.includes(tag)),
      ).toBe(true);
    });
  });

  describe("folding", () => {
    it("folds a prologue starting after the leading keyword", () => {
      const text = "PREFIX ex: <http://example.org/>\nSELECT ?s WHERE { ?s ex:p 'lit' }";

      expect(foldOf("Prologue", text)).toEqual({ from: 7, to: 32 });
    });

    it("registers fold functions on graph pattern and quad data nodes", () => {
      const text =
        "PREFIX ex: <http://example.org/>\nSELECT ?s WHERE { GRAPH <urn:x> { ?s ?p ?o } } LIMIT 10";
      const patterns: unknown[] = [];

      sparql()
        .language.parser.parse(text)
        .iterate({
          enter(node) {
            if (node.name === "GroupGraphPattern" || node.name === "QuadData") {
              patterns.push(typeof node.type.prop(foldNodeProp));
            }
            return true;
          },
        });

      expect(patterns).toEqual(["function", "function"]);
    });
  });
});
