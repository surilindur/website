import { afterEach, describe, expect, it, vi } from "vitest";
import { render, cleanup } from "vitest-browser-react";
import { InlineSvg } from "@/components/results/inline-svg";

type ChangeHandler = (inView: boolean, entry: { target: Element }) => void;

const onErrorSpy = vi.hoisted(() => vi.fn());

// Capture the latest onChange handler passed to useInView.
const changeHandlers = vi.hoisted<{ store: ChangeHandler[] }>(() => ({ store: [] }));

vi.mock("react-intersection-observer", () => ({
  useInView: (options: { onChange: ChangeHandler }) => {
    changeHandlers.store.push(options.onChange);
    return { ref: (element: Element | null) => element };
  },
}));

const fetchSpy = vi.hoisted(() => vi.fn());
vi.stubGlobal("fetch", fetchSpy);

describe("InlineSvg", () => {
  function enterView(inView: boolean, target: Element): void {
    const handler = changeHandlers.store.at(-1);
    if (!handler) throw new Error("useInView was not called");
    handler(inView, { target });
  }

  async function renderedSvg(): Promise<SVGSVGElement> {
    return vi.waitFor(() => {
      const found = document.querySelector("svg");
      if (!found) throw new Error("not rendered yet");
      return found as unknown as SVGSVGElement;
    });
  }

  afterEach(() => {
    cleanup();
    changeHandlers.store.length = 0;
    onErrorSpy.mockReset();
    fetchSpy.mockReset();
  });

  it("renders a placeholder and loads the svg once in view", async () => {
    fetchSpy.mockResolvedValue(
      new Response('<svg><path fill="#000000" stroke="#ffffff" /></svg>', {
        headers: { "content-type": "image/svg+xml" },
      }),
    );

    const { container } = await render(
      <InlineSvg url="https://example.org/x.svg" onError={onErrorSpy} />,
    );
    expect(container.querySelector("span.inlinesvg")).not.toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();

    enterView(true, container.querySelector("span.inlinesvg")!);

    await vi.waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith("https://example.org/x.svg", {
        headers: { accept: "image/svg+xml" },
      }),
    );
    const svg = await renderedSvg();

    expect(svg.getAttribute("color")).toBe("currentColor");
    expect(svg.classList.contains("compound")).toBe(true);
    expect(svg.querySelector("path")!.getAttribute("fill")).toBe("currentColor");
    expect(svg.querySelector("path")!.getAttribute("stroke")).toBe("#ffffff");
    expect(onErrorSpy).not.toHaveBeenCalled();
  });

  it("does not load the svg again after a second change to in view", async () => {
    fetchSpy.mockResolvedValue(new Response("<svg><rect /></svg>"));

    const { container } = await render(
      <InlineSvg url="https://example.org/x.svg" onError={onErrorSpy} />,
    );
    const target = container.querySelector("span.inlinesvg")!;

    enterView(true, target);
    await renderedSvg();

    // The `loaded` state guard prevents reloading once the svg has been fetched.
    enterView(true, target);
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("strips background rectangles and recolours black elements", async () => {
    fetchSpy.mockResolvedValue(new Response('<svg><rect width="50" /><g fill="#000000" /></svg>'));

    const { container } = await render(
      <InlineSvg url="https://example.org/x.svg" onError={onErrorSpy} />,
    );
    enterView(true, container.querySelector("span.inlinesvg")!);

    const svg = await renderedSvg();

    expect(svg.querySelector("rect")).toBeNull();
    expect(svg.querySelector("g")!.getAttribute("fill")).toBe("currentColor");
  });

  it("reports the status code when the response is not ok", async () => {
    fetchSpy.mockResolvedValue(new Response("", { status: 404 }));

    const { container } = await render(
      <InlineSvg url="https://example.org/x.svg" onError={onErrorSpy} />,
    );
    const placeholder = container.querySelector("span.inlinesvg")!;

    enterView(true, placeholder);

    await vi.waitFor(() => expect(placeholder.textContent).toBe("404"));
    expect(placeholder.classList.contains("error")).toBe(true);
    expect(onErrorSpy).not.toHaveBeenCalled();

    // The failure is also announced to screen readers via a live region.
    const status = container.querySelector('[role="status"]')!;
    expect(status.getAttribute("aria-live")).toBe("polite");
    await vi.waitFor(() => expect(status.textContent).toBe("Could not load image (404)."));
  });

  it("reports an error when the response contains no svg", async () => {
    fetchSpy.mockResolvedValue(new Response("<div></div>"));

    const { container } = await render(
      <InlineSvg url="https://example.org/x.svg" onError={onErrorSpy} />,
    );
    const placeholder = container.querySelector("span.inlinesvg")!;

    enterView(true, placeholder);

    await vi.waitFor(() => expect(placeholder.textContent).toBe("NO IMAGE"));
    expect(placeholder.classList.contains("error")).toBe(true);

    // The failure is announced to screen readers without the status code.
    const status = container.querySelector('[role="status"]')!;
    await vi.waitFor(() => expect(status.textContent).toBe("Could not load image."));
  });

  it("reports an error when the sanitized svg fails to parse", async () => {
    // The raw control character survives sanitization, but strict XML parsing rejects it.
    fetchSpy.mockResolvedValue(new Response("<svg><text>\u0001</text></svg>"));

    const { container } = await render(
      <InlineSvg url="https://example.org/x.svg" onError={onErrorSpy} />,
    );
    enterView(true, container.querySelector("span.inlinesvg")!);

    await vi.waitFor(() =>
      expect(container.querySelector("span.inlinesvg")!.textContent).toBe("NO IMAGE"),
    );
    // The failing parse is never attached to the page, and no error callback fires.
    expect(document.querySelector("svg")).toBeNull();
    expect(container.querySelector("span.inlinesvg")!.classList.contains("error")).toBe(true);
    expect(onErrorSpy).not.toHaveBeenCalled();
  });

  it("strips script elements and event handlers from the svg", async () => {
    fetchSpy.mockResolvedValue(
      new Response('<svg><script>alert(1)</script><path onload="alert(2)" /></svg>'),
    );

    const { container } = await render(
      <InlineSvg url="https://example.org/x.svg" onError={onErrorSpy} />,
    );
    enterView(true, container.querySelector("span.inlinesvg")!);

    const svg = await renderedSvg();
    expect(svg.querySelector("script")).toBeNull();
    expect(svg.querySelector("path")!.hasAttribute("onload")).toBe(false);
  });

  it("reports the error to the caller when fetching fails", async () => {
    fetchSpy.mockRejectedValue(new Error("boom"));

    const { container } = await render(
      <InlineSvg url="https://example.org/x.svg" onError={onErrorSpy} />,
    );
    enterView(true, container.querySelector("span.inlinesvg")!);

    await vi.waitFor(() =>
      expect(onErrorSpy).toHaveBeenCalledWith(expect.objectContaining({ message: "boom" })),
    );
  });
});
