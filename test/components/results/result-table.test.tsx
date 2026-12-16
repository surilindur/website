import type * as RDF from "@rdfjs/types";
import { DataFactory } from "rdf-data-factory";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import type { QueryResult } from "@/logic/types";
import type { TemplateRenderer } from "@idsm-src/template-renderer";
import { ResultTable } from "@/components/results/result-table";

// Captures the props DataTable would receive without rendering it, so the
// column definitions can be inspected and invoked directly.
const dataTableSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/results/data-table", () => ({
  DataTable: (props: unknown) => {
    dataTableSpy(props);
    return null;
  },
}));

vi.mock("@/components/results/result-term", () => ({
  ResultTerm: () => <span className="mocked-term" />,
}));

const infoAlertSpy = vi.hoisted(() => vi.fn());
vi.mock("@/components/alerts/info-alert", () => ({
  InfoAlert: (props: { message: string }) => infoAlertSpy(props),
}));

describe("ResultTable", () => {
  const df = new DataFactory();

  type Column = {
    accessorFn?: unknown;
    header?: unknown;
    cell?: (props: { row: { getValue: (id: string) => RDF.Term } }) => unknown;
  };

  function lastTableProps(): { columns: unknown[]; data: Record<string, RDF.Term>[] } {
    return dataTableSpy.mock.calls.at(-1)![0];
  }

  beforeEach(() => {
    dataTableSpy.mockReset();
    infoAlertSpy.mockReset();
  });

  afterEach(() => cleanup());

  it("passes bindings variables and rows to the data table", async () => {
    const renderer = {} as TemplateRenderer;
    const result: QueryResult = {
      type: "bindings",
      duration: 2_000,
      variables: [df.variable("s"), df.variable("o")],
      bindings: [
        // RDF.Bindings is an iterable of (variable, term) pairs (a Map-based stand-in)
        new Map<RDF.Variable, RDF.Term>([
          [df.variable("s"), df.namedNode("https://example.org/s")],
          [df.variable("o"), df.literal("value")],
        ]) as unknown as RDF.Bindings,
        new Map<RDF.Variable, RDF.Term>([
          [df.variable("s"), df.blankNode("b0")],
          [df.variable("o"), df.literal("other")],
        ]) as unknown as RDF.Bindings,
      ],
    };

    await render(<ResultTable result={result} renderer={renderer} />);

    await vi.waitFor(() => expect(dataTableSpy).toHaveBeenCalled());
    const { columns, data } = lastTableProps();
    expect(data).toEqual([
      { s: df.namedNode("https://example.org/s"), o: df.literal("value") },
      { s: df.blankNode("b0"), o: df.literal("other") },
    ]);
    expect(columns.length).toBe(2);

    // Invoke each column's header and cells so all render functions run,
    // including the sort button's onClick handler.
    const toggleSorting = vi.fn();
    for (const column of columns as Column[]) {
      expect(typeof column.cell).toBe("function");
      const element = (column.header as any)({
        column: { toggleSorting, getIsSorted: () => false },
      }) as { props: { onClick?: () => void } };
      element.props.onClick!();
      for (const row of data) {
        expect(column.cell!({ row: { getValue: (id) => row[id] } })).not.toBeUndefined();
      }
    }
    expect(toggleSorting).toHaveBeenCalledWith(false);
  });

  it("maps quads to subject, predicate, object and graph columns", async () => {
    const renderer = {} as TemplateRenderer;
    const quad = df.quad(
      df.namedNode("https://example.org/s"),
      df.namedNode("http://schema.org/name"),
      df.literal("Example"),
      df.namedNode("https://example.org/g"),
    );

    await render(
      <ResultTable
        result={{ type: "quads", duration: 1_500, quads: [quad] }}
        renderer={renderer}
      />,
    );

    await vi.waitFor(() => expect(dataTableSpy).toHaveBeenCalled());
    const { columns, data } = lastTableProps();
    expect(data).toEqual([
      { subject: quad.subject, predicate: quad.predicate, object: quad.object, graph: quad.graph },
    ]);
    expect(columns.length).toBe(4);

    // Quad headers are plain strings; cells render the ResultTerm mock.
    for (const column of columns as Column[]) {
      expect(typeof column.header).toBe("function");
      expect((column.header as any)()).toBeDefined();
      for (const _ of data) {
        expect(column.cell!({ row: { getValue: () => df.namedNode("x") } })).not.toBeUndefined();
      }
    }
  });

  it("shows an info alert for unsupported result types", async () => {
    const renderer = {} as TemplateRenderer;

    await render(<ResultTable result={{ type: "void", duration: 0 }} renderer={renderer} />);

    expect(dataTableSpy).not.toHaveBeenCalled();
    expect(infoAlertSpy).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Unsupported result type void" }),
    );
  });
});
