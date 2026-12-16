import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "vitest-browser-react";

vi.mock("@/views/project-overview", () => ({
  ProjectOverview: () => <div data-view="project" />,
}));

vi.mock("@/views/schema-overview", () => ({
  SchemaOverview: ({ endpoints }: { endpoints: unknown[] }) => (
    <div data-view="schema" data-endpoints={String(endpoints.length)} />
  ),
}));

vi.mock("@/views/term-inspector", () => ({
  TermInspector: ({ endpoints, templates }: { endpoints: unknown[]; templates: string[] }) => (
    <div
      data-view="term"
      data-endpoints={String(endpoints.length)}
      data-templates={templates.join(",")}
    />
  ),
}));

vi.mock("@/views/sparql-interface", () => ({
  SPARQLInterface: ({
    query,
    sparqlDebugger,
    endpoints,
    templates,
  }: {
    query: string;
    sparqlDebugger: string;
    endpoints: unknown[];
    templates: string[];
  }) => (
    <div
      data-view="sparql"
      data-query={query}
      data-sparql-debugger={sparqlDebugger}
      data-endpoints={String(endpoints.length)}
      data-templates={templates.join(",")}
    />
  ),
}));

vi.mock("@/views/sachem-interface", () => ({
  SachemInterface: ({ endpoint, pageSize }: { endpoint: string; pageSize: number }) => (
    <div data-view="sachem" data-endpoint={endpoint} data-page-size={String(pageSize)} />
  ),
}));

import { MemoryRouter } from "react-router";
import { Main } from "@/layout/main";

describe("Main", () => {
  const renderAt = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Main />
      </MemoryRouter>,
    );

  afterEach(() => {
    cleanup();
  });

  it.each([
    ["/", "project"],
    ["/overview", "schema"],
    ["/inspect", "term"],
    ["/sparql", "sparql"],
    ["/sachem", "sachem"],
  ])("renders the %s route for path %s", async (path, view) => {
    const { container } = await renderAt(path);

    expect(container.querySelector("main")?.getAttribute("class")).toBe("flex flex-col grow");
    expect(container.querySelectorAll("[data-view]")).toHaveLength(1);
    expect(container.querySelector(`[data-view="${view}"]`)).not.toBeNull();
  });

  it("passes the sparql route props", async () => {
    const { container } = await renderAt("/sparql");
    const sparql = container.querySelector("[data-view='sparql']");

    expect(sparql?.getAttribute("data-query")).toContain("SELECT ?s ?p ?o");
    expect(sparql?.getAttribute("data-sparql-debugger")).toBe(import.meta.env.VITE_DEBUGGER_URL);
    expect(sparql?.getAttribute("data-endpoints")).toBe("9");
    expect(sparql?.getAttribute("data-templates")).toBe(import.meta.env.VITE_INLINE_TEMPLATES_URL);
  });

  it("passes the overview route props", async () => {
    const { container } = await renderAt("/overview");
    expect(container.querySelector("[data-view='schema']")?.getAttribute("data-endpoints")).toBe(
      "9",
    );
  });

  it("passes the inspect route props", async () => {
    const { container } = await renderAt("/inspect");
    const term = container.querySelector("[data-view='term']");
    expect(term?.getAttribute("data-endpoints")).toBe("9");
    expect(term?.getAttribute("data-templates")).toBe(import.meta.env.VITE_INLINE_TEMPLATES_URL);
  });

  it("passes the sachem route props", async () => {
    const { container } = await renderAt("/sachem");
    const sachem = container.querySelector("[data-view='sachem']");

    expect(sachem?.getAttribute("data-endpoint")).toBe(
      "https://idsm.elixir-czech.cz/sparql/endpoint/idsm",
    );
    expect(sachem?.getAttribute("data-page-size")).toBe("80");
  });
});
