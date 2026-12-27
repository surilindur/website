import type * as RDF from "@rdfjs/types";
import { DataFactory } from "rdf-data-factory";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import type { QueryResult } from "@/logic/types";
import type { TemplateRenderer } from "@idsm-src/template-renderer";

const inlineSvgSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/results/inline-svg", () => ({
  InlineSvg: (props: object) => <span data-testid="inline-svg">{inlineSvgSpy(props)}</span>,
}));

import { ResultCards } from "@/components/results/result-cards";

describe("ResultCards", () => {
  const df = new DataFactory();

  // The component looks up values by plain string key.
  function bindings(entries: [string, RDF.Term][]): RDF.Bindings {
    return new Map(entries) as unknown as RDF.Bindings;
  }

  function bindingsResult(rows: RDF.Bindings[]): QueryResult & { type: "bindings" } {
    return { type: "bindings", duration: 1_000, variables: [], bindings: rows };
  }

  const setPage = vi.fn();
  const onError = vi.fn();
  const renderer = {} as TemplateRenderer;

  beforeEach(() => {
    setPage.mockReset();
    onError.mockReset();
    inlineSvgSpy.mockReset();
  });

  afterEach(() => cleanup());

  it("renders a card per binding with image, label and pagination", async () => {
    await render(
      <ResultCards
        page={1}
        pageSize={2}
        result={bindingsResult([
          // Mapped compound: has both an image url and a dataset link.
          bindings([["compound", df.namedNode("http://purl.obolibrary.org/obo/CHEBI_123")]]),
          // Unknown compound: no image, no dataset link, falls back to the uri as text.
          bindings([["compound", df.namedNode("https://example.org/x")]]),
        ])}
        renderer={renderer}
        setPage={setPage}
        onError={onError}
      />,
    );

    await vi.waitFor(() => expect(inlineSvgSpy).toHaveBeenCalledTimes(1));
    const imageProps = inlineSvgSpy.mock.calls.at(-1)![0] as { url: string; onError: unknown };
    expect(imageProps.url).toBe("https://idsm.elixir-czech.cz/chemweb/chebi/compound/svg?id=123");
    expect(imageProps.onError).toBe(onError);

    const links = document.querySelectorAll("a");
    expect(links).toHaveLength(2);
    expect(links[0]!.getAttribute("href")).toBe("https://www.ebi.ac.uk/chebi/CHEBI:123");
    // The unknown compound falls back to its own uri as the link.
    expect(links[1]!.getAttribute("href")).toBe("https://example.org/x");
    expect(links[0]!.getAttribute("target")).toBe("_blank");
    // "external" marks the link as off-site; "_blank" isolates the opened page.
    expect(links[0]!.getAttribute("rel")).toBe("external");
    // The unknown compound has no image, so a placeholder is shown instead.
    expect(document.body.textContent).toContain("No image");
  });

  it("uses the label text when present", async () => {
    await render(
      <ResultCards
        page={0}
        pageSize={10}
        result={bindingsResult([
          bindings([
            ["compound", df.namedNode("https://example.org/x")],
            ["label", df.literal("Aspirin")],
          ]),
        ])}
        renderer={renderer}
        setPage={setPage}
        onError={onError}
      />,
    );

    await vi.waitFor(() => expect(document.querySelector("a")).not.toBeNull());
    expect(document.querySelector("a span:last-of-type")!.textContent).toBe("Aspirin");
  });

  it("shows the result range message", async () => {
    await render(
      <ResultCards
        page={2}
        pageSize={4}
        result={bindingsResult([
          // Mapped compound: has an image url.
          bindings([["compound", df.namedNode("http://purl.obolibrary.org/obo/CHEBI_456")]]),
          // Unknown compound: no image, falls back to a text placeholder.
          bindings([["compound", df.namedNode("https://example.org/y")]]),
        ])}
        renderer={renderer}
        setPage={setPage}
        onError={onError}
      />,
    );

    await vi.waitFor(() => expect(document.body.textContent).toContain("[ 9 .. 10 ]"));
    // One compound has an image, the other shows the placeholder.
    expect(inlineSvgSpy).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).toContain("No image");
  });

  it("shows no range message for a single-binding page", async () => {
    await render(
      <ResultCards
        page={3}
        pageSize={4}
        result={bindingsResult([bindings([["compound", df.namedNode("https://example.org/z")]])])}
        renderer={renderer}
        setPage={setPage}
        onError={onError}
      />,
    );

    await vi.waitFor(() => expect(document.body.textContent).toContain("[ 13 .. 13 ]"));
    // A non-empty page never carries a "no more results" note.
    expect(document.body.textContent).not.toContain("No more results");
  });

  it("enables previous on later pages and disables next for partial pages", async () => {
    await render(
      <ResultCards
        page={2}
        pageSize={4}
        result={bindingsResult([bindings([["compound", df.namedNode("https://example.org/x")]])])}
        renderer={renderer}
        setPage={setPage}
        onError={onError}
      />,
    );

    await vi.waitFor(() => expect(document.body.textContent).toContain("[ 9 .. 9 ]"));

    const [previous, next] = document.querySelectorAll("button");
    expect(previous!.hasAttribute("disabled")).toBe(false);
    // One binding is fewer than the page size, so there is no next page.
    expect(next!.hasAttribute("disabled")).toBe(true);

    previous!.click();
    expect(setPage).toHaveBeenCalledWith(1);
  });

  it("enables next for full pages and disables previous on the first page", async () => {
    const view = await render(
      <ResultCards
        page={0}
        pageSize={2}
        result={bindingsResult([
          bindings([["compound", df.namedNode("https://example.org/x")]]),
          bindings([["compound", df.namedNode("https://example.org/y")]]),
        ])}
        renderer={renderer}
        setPage={setPage}
        onError={onError}
      />,
    );

    await vi.waitFor(() => expect(document.body.textContent).toContain("[ 1 .. 2 ]"));
    expect(view.getByText("Showing rows [ 1 .. 2 ]")).not.toBeNull();

    const [previous, next] = document.querySelectorAll("button");
    expect(previous!.hasAttribute("disabled")).toBe(true);
    // The bindings list is full, so another page may exist.
    expect(next!.hasAttribute("disabled")).toBe(false);

    next!.click();
    expect(setPage).toHaveBeenCalledWith(1);
  });

  it("renders a no results message for empty bindings", async () => {
    const view = await render(
      <ResultCards
        page={0}
        pageSize={4}
        result={bindingsResult([])}
        renderer={renderer}
        setPage={setPage}
        onError={onError}
      />,
    );

    expect(view.getByText("No results")).not.toBeNull();
    expect(document.querySelector("button")).toBeNull();
  });
});
