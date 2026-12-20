import type * as RDF from "@rdfjs/types";
import type { TemplateRenderer } from "@idsm-src/template-renderer";
import { DataFactory } from "rdf-data-factory";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import { ResultTerm } from "@/components/results/result-term";

const useOnInViewSpy = vi.hoisted(() => vi.fn());

// The component only ever calls `render`, so a stub carrying just that method is enough.
function fakeRenderer(render: (term: RDF.Term) => Promise<string>): TemplateRenderer {
  return { render } as unknown as TemplateRenderer;
}

vi.mock("react-intersection-observer", () => ({
  useOnInView: useOnInViewSpy,
}));

describe("ResultTerm", () => {
  const df = new DataFactory();

  beforeEach(() => {
    useOnInViewSpy.mockReset();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("renders a skeleton while the term is not yet visualised", async () => {
    const renderTerm = vi.fn((term: RDF.Term) => Promise.resolve(`<span>${term.value}</span>`));
    useOnInViewSpy.mockReturnValue(vi.fn());

    const { container } = await render(
      <ResultTerm
        term={df.namedNode("https://example.org/s")}
        renderer={fakeRenderer(renderTerm)}
      />,
    );

    expect(container.querySelector("[data-slot=skeleton]")).not.toBeNull(); // skeleton, not the term div
    expect(renderTerm).not.toHaveBeenCalled();
  });

  it("visualises the term once it is in view", async () => {
    const renderTerm = vi.fn((term: RDF.Term) => Promise.resolve(`<i>${term.value}</i>`));
    useOnInViewSpy.mockImplementation((callback) => {
      callback(true, undefined);
      return vi.fn();
    });

    const { container } = await render(
      <ResultTerm
        term={df.namedNode("https://example.org/s")}
        renderer={fakeRenderer(renderTerm)}
      />,
    );

    await vi.waitFor(() =>
      expect(container.querySelector(".term")!.textContent).toBe("https://example.org/s"),
    );
  });

  it("renders the error when visualisation fails", async () => {
    const renderTerm = vi.fn(() => Promise.reject(new Error("boom")));
    useOnInViewSpy.mockImplementation((callback) => {
      callback(true, undefined);
      return vi.fn();
    });

    const { container } = await render(
      <ResultTerm
        term={df.namedNode("https://example.org/bad")}
        renderer={fakeRenderer(renderTerm)}
      />,
    );

    await vi.waitFor(() =>
      expect(container.querySelector(".term pre.error")!.textContent).toBe("Error: boom"),
    );
  });

  it("does not call the renderer when there is no term", async () => {
    const renderTerm = vi.fn();
    useOnInViewSpy.mockImplementation((callback) => {
      callback(true, undefined);
      return vi.fn();
    });

    await render(<ResultTerm term={undefined} renderer={fakeRenderer(renderTerm)} />);

    expect(renderTerm).not.toHaveBeenCalled();
  });

  it("does not call the renderer when it is out of view", async () => {
    const renderTerm = vi.fn((term: RDF.Term) => Promise.resolve(`<i>${term.value}</i>`));
    useOnInViewSpy.mockReturnValue(vi.fn());

    await render(
      <ResultTerm
        term={df.namedNode("https://example.org/s")}
        renderer={fakeRenderer(renderTerm)}
      />,
    );

    expect(renderTerm).not.toHaveBeenCalled();
  });

  it("copies the term value to the clipboard", async () => {
    vi.useFakeTimers(); // required: CopyButton schedules a reset timeout after copying
    const writeTextSpy = vi
      .spyOn(globalThis.navigator.clipboard, "writeText")
      .mockImplementation(() => Promise.resolve());

    useOnInViewSpy.mockReturnValue(vi.fn());

    const { container } = await render(
      <ResultTerm
        term={df.literal("copy me")}
        renderer={fakeRenderer(() => Promise.resolve(""))}
      />,
    );

    const button = container.querySelector("button")!;
    button.click();
    await Promise.resolve(); // flush the clipboard promise

    expect(writeTextSpy).toHaveBeenCalledWith("copy me");

    // The confirmation is temporary: let the reset timeout fire.
    button.click();
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(1_000);
  });

  it("shows no copy button without a term", async () => {
    useOnInViewSpy.mockReturnValue(vi.fn());

    const { container } = await render(
      <ResultTerm term={undefined} renderer={fakeRenderer(() => Promise.resolve(""))} />,
    );

    expect(container.querySelector("button")).toBeNull();
  });
});
