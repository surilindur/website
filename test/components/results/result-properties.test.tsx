import type * as RDF from "@rdfjs/types";
import { DataFactory } from "rdf-data-factory";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import type { TemplateRenderer } from "@idsm-src/template-renderer";

const resultTermSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/results/result-term", () => ({
  ResultTerm: (props: { term: RDF.Term | undefined }) => (
    <span data-testid="result-term">{resultTermSpy(props.term?.value)}</span>
  ),
}));

import { ResultProperties } from "@/components/results/result-properties";

describe("ResultProperties", () => {
  const df = new DataFactory();

  const setPage = vi.fn();
  const renderer = {} as TemplateRenderer;

  beforeEach(() => {
    setPage.mockReset();
    resultTermSpy.mockReset();
  });

  afterEach(() => cleanup());

  it("renders a row with the predicate and object for each property", async () => {
    await render(
      <ResultProperties
        page={0}
        pageSize={2}
        properties={[
          {
            predicate: df.namedNode("http://purl.org/dc/elements/1.1/title"),
            object: df.literal("Aspirin"),
          },
          {
            predicate: df.namedNode("http://www.w3.org/2000/01/rdf-schema#label"),
            object: undefined,
          },
        ]}
        renderer={renderer}
        setPage={setPage}
      />,
    );

    expect(document.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(resultTermSpy.mock.calls.map(([term]) => term)).toEqual([
      "http://purl.org/dc/elements/1.1/title",
      "Aspirin",
      "http://www.w3.org/2000/01/rdf-schema#label",
      undefined,
    ]);
  });

  it("renders the table header", async () => {
    const view = await render(
      <ResultProperties
        page={0}
        pageSize={2}
        properties={[]}
        renderer={renderer}
        setPage={setPage}
      />,
    );

    expect(view.getByText("Property")).not.toBeNull();
    expect(view.getByText("Value")).not.toBeNull();
    expect(document.querySelectorAll("tbody tr")).toHaveLength(0);
  });

  it("shows the displayed property range", async () => {
    await render(
      <ResultProperties
        page={2}
        pageSize={4}
        properties={[
          { predicate: df.namedNode("https://example.org/p"), object: df.literal("v") },
          { predicate: df.namedNode("https://example.org/q"), object: df.literal("w") },
        ]}
        renderer={renderer}
        setPage={setPage}
      />,
    );

    await vi.waitFor(() => expect(document.body.textContent).toContain("[ 9 .. 10 ]"));
  });

  it("disables previous on the first page and next for partial pages", async () => {
    const view = await render(
      <ResultProperties
        page={0}
        pageSize={2}
        properties={[{ predicate: df.namedNode("https://example.org/p"), object: df.literal("v") }]}
        renderer={renderer}
        setPage={setPage}
      />,
    );

    await vi.waitFor(() => expect(document.body.textContent).toContain("[ 1 .. 1 ]"));
    const [previous, next] = document.querySelectorAll("button");
    expect(previous!.hasAttribute("disabled")).toBe(true);
    // One property is fewer than the page size, so there is no next page.
    expect(next!.hasAttribute("disabled")).toBe(true);
    previous!.click();
    next!.click();
    expect(setPage).not.toHaveBeenCalled();

    expect(view.getByText("Previous")).not.toBeNull();
    expect(view.getByText("Next")).not.toBeNull();
  });

  it("calls setPage when navigating with full pages on later pages", async () => {
    await render(
      <ResultProperties
        page={2}
        pageSize={4}
        properties={[
          { predicate: df.namedNode("https://example.org/p"), object: df.literal("v") },
          { predicate: df.namedNode("https://example.org/q"), object: df.literal("w") },
          { predicate: df.namedNode("https://example.org/r"), object: df.literal("x") },
          { predicate: df.namedNode("https://example.org/s"), object: df.literal("y") },
        ]}
        renderer={renderer}
        setPage={setPage}
      />,
    );

    await vi.waitFor(() => expect(document.body.textContent).toContain("[ 9 .. 12 ]"));
    const [previous, next] = document.querySelectorAll("button");
    expect(previous!.hasAttribute("disabled")).toBe(false);
    // The properties list is full, so another page may exist.
    expect(next!.hasAttribute("disabled")).toBe(false);

    previous!.click();
    next!.click();
    expect(setPage).toHaveBeenNthCalledWith(1, 1);
    expect(setPage).toHaveBeenNthCalledWith(2, 3);
  });
});
